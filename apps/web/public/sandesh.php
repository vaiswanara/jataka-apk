<?php
/**
 * e-Jataka 1.0 - Sandesh Portal & e-PATA Classroom Manager
 * 
 * 100% ISOLATED & INDEPENDENT:
 * - Does not touch or alter any React or static build logic.
 * - Manages:
 *   1) `broadcast.json` (Student Notices & Announcements)
 *   2) `lessons.json` (e-PATA Vedic Astrology Video Lessons & Study Notes)
 *   3) `live-classes.json` (Live Class Schedule)
 * 
 * SECURITY SPECIFICATIONS:
 * - SHA-256 password hash comparison with constant-time hash_equals()
 * - Brute-Force Rate Limiting (locks out after 5 consecutive failed attempts)
 * - Anti-CSRF Token verification on every POST request
 * - Secure Cookie flags (HttpOnly, SameSite=Strict, Secure over HTTPS)
 * - Atomic file writes with LOCK_EX for zero data corruption
 * - Output escaping (htmlspecialchars) to eliminate XSS
 */

declare(strict_types=1);

// Security response headers
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: strict-origin-when-cross-origin');

// Configure hardened session cookies
ini_set('session.cookie_httponly', '1');
ini_set('session.cookie_samesite', 'Strict');
if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
    ini_set('session.cookie_secure', '1');
}

session_start();

if (!isset($_SERVER['REQUEST_METHOD'])) {
    $_SERVER['REQUEST_METHOD'] = 'GET';
}

// -----------------------------------------------------------------------------
// CONFIGURATION & CREDENTIALS
// -----------------------------------------------------------------------------
// SHA-256 Hash of your admin password:
define('ADMIN_PASSWORD_HASH', 'b8ffa75cdfcd1e2a919e55e190e4ae56968c0154e45e547a8a3ee744d3d68638');

// Target JSON files in the same directory
define('BROADCAST_FILE', __DIR__ . '/broadcast.json');
define('LESSONS_FILE', __DIR__ . '/lessons.json');
define('LIVE_CLASSES_FILE', __DIR__ . '/live-classes.json');
define('CONFIG_FILE', __DIR__ . '/config.json');

// Session idle timeout: 30 minutes
define('SESSION_TIMEOUT', 1800);

// Rate limiting settings
define('MAX_LOGIN_ATTEMPTS', 5);
define('LOCKOUT_TIME', 900); // 15 minutes lockout

// -----------------------------------------------------------------------------
// SECURITY HELPERS
// -----------------------------------------------------------------------------

function sanitize(string $data): string {
    return htmlspecialchars(trim($data), ENT_QUOTES, 'UTF-8');
}

function getCsrfToken(): string {
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function verifyCsrfToken(?string $token): bool {
    if (empty($token) || empty($_SESSION['csrf_token'])) {
        return false;
    }
    return hash_equals($_SESSION['csrf_token'], $token);
}

function getClientIp(): string {
    return preg_replace('/[^0-9a-fA-F:.]/', '', $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
}

function getIpThrottleFile(): string {
    $ip = getClientIp();
    $hash = hash('sha256', $ip . '_ej_admin_salt_94290');
    return sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'ej_th_' . substr($hash, 0, 16) . '.json';
}

function isLockedOut(): bool {
    if (!empty($_SESSION['lockout_until']) && time() < $_SESSION['lockout_until']) {
        return true;
    }
    $file = getIpThrottleFile();
    if (file_exists($file)) {
        $data = json_decode((string)@file_get_contents($file), true);
        if (is_array($data)) {
            if (!empty($data['lockout_until']) && time() < $data['lockout_until']) {
                return true;
            }
            if (!empty($data['lockout_until']) && time() >= $data['lockout_until']) {
                @unlink($file);
            }
        }
    }
    return false;
}

function recordFailedLogin(): void {
    $_SESSION['failed_attempts'] = ($_SESSION['failed_attempts'] ?? 0) + 1;
    if ($_SESSION['failed_attempts'] >= MAX_LOGIN_ATTEMPTS) {
        $_SESSION['lockout_until'] = time() + LOCKOUT_TIME;
    }

    $file = getIpThrottleFile();
    $data = ['attempts' => 0, 'lockout_until' => 0];
    if (file_exists($file)) {
        $loaded = json_decode((string)@file_get_contents($file), true);
        if (is_array($loaded)) {
            $data = $loaded;
        }
    }
    $data['attempts'] = ($data['attempts'] ?? 0) + 1;
    if ($data['attempts'] >= MAX_LOGIN_ATTEMPTS) {
        $data['lockout_until'] = time() + LOCKOUT_TIME;
    }
    @file_put_contents($file, json_encode($data), LOCK_EX);
    sleep(1);
}

function resetFailedLogins(): void {
    unset($_SESSION['failed_attempts'], $_SESSION['lockout_until']);
    $file = getIpThrottleFile();
    if (file_exists($file)) {
        @unlink($file);
    }
}

// Check session expiration
if (!empty($_SESSION['logged_in'])) {
    if (time() - ($_SESSION['last_activity'] ?? 0) > SESSION_TIMEOUT) {
        session_unset();
        session_destroy();
        header('Location: ' . $_SERVER['PHP_SELF'] . '?msg=session_expired');
        exit;
    }
    $_SESSION['last_activity'] = time();
}

// -----------------------------------------------------------------------------
// LESSONS STORAGE HELPERS
// -----------------------------------------------------------------------------

function extractYoutubeId(string $input): string {
    $input = trim($input);
    if (preg_match('/^[a-zA-Z0-9_-]{11}$/', $input)) {
        return $input;
    }
    if (preg_match('/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/', $input, $matches)) {
        return $matches[1];
    }
    return $input;
}

function readLessons(): array {
    if (!file_exists(LESSONS_FILE)) {
        return [];
    }
    $raw = (string)@file_get_contents(LESSONS_FILE);
    $decoded = json_decode($raw, true);
    $list = [];
    if (is_array($decoded)) {
        if (isset($decoded['lessons']) && is_array($decoded['lessons'])) {
            $list = $decoded['lessons'];
        } elseif (array_is_list($decoded)) {
            $list = $decoded;
        }
    }
    foreach ($list as &$item) {
        if (!is_array($item)) continue;
        if (empty($item['videoUrl']) && !empty($item['videoId'])) {
            $item['videoUrl'] = "https://www.youtube.com/watch?v={$item['videoId']}";
        }
        if (empty($item['videoId']) && !empty($item['videoUrl'])) {
            $item['videoId'] = extractYoutubeId($item['videoUrl']);
        }
    }
    unset($item);
    return $list;
}

function saveLessons(array $lessons): bool {
    $clean = [];
    foreach ($lessons as $l) {
        if (!is_array($l)) continue;
        $vid = extractYoutubeId($l['videoUrl'] ?? $l['videoId'] ?? '');
        $videoUrl = !empty($l['videoUrl']) ? $l['videoUrl'] : ($vid ? "https://www.youtube.com/watch?v={$vid}" : '');
        $thumbnail = !empty($l['thumbnail']) ? $l['thumbnail'] : ($vid ? "https://img.youtube.com/vi/{$vid}/mqdefault.jpg" : '');
        $clean[] = [
            'id' => !empty($l['id']) ? $l['id'] : (($l['playlist'] ?? 'general') . '_' . $vid),
            'playlist' => $l['playlist'] ?? 'Vedic Astrology Lessons',
            'title' => $l['title'] ?? 'Untitled Lesson',
            'videoUrl' => $videoUrl,
            'pdfLink' => $l['pdfLink'] ?? '',
            'docxUrl' => $l['docxUrl'] ?? '',
            'url' => $l['url'] ?? '',
            'thumbnail' => $thumbnail,
            'status' => (isset($l['status']) && strtoupper($l['status']) === 'OFF') ? 'OFF' : 'ON',
        ];
    }
    $payload = [
        'lessons' => array_values($clean),
    ];
    $json = json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    return @file_put_contents(LESSONS_FILE, $json, LOCK_EX) !== false;
}

function readServerConfig(): array {
    $defaults = [
        'broadcastFeedUrl' => 'https://vaiswanara.com/jataka/broadcast.json',
        'lessonsFeedUrl' => 'https://vaiswanara.com/jataka/lessons.json',
    ];
    if (file_exists(CONFIG_FILE)) {
        $raw = (string)@file_get_contents(CONFIG_FILE);
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            return array_merge($defaults, $decoded);
        }
    }
    return $defaults;
}

function saveServerConfig(string $broadcastUrl, string $lessonsUrl): bool {
    $data = [
        'broadcastFeedUrl' => trim($broadcastUrl) ?: 'https://vaiswanara.com/jataka/broadcast.json',
        'lessonsFeedUrl' => trim($lessonsUrl) ?: 'https://vaiswanara.com/jataka/lessons.json',
        'liveClassesFeedUrl' => readServerConfig()['liveClassesFeedUrl'] ?? 'https://vaiswanara.com/jataka/live-classes.json',
        '_comment' => 'Runtime feed URLs for e-Jataka student application. Modify here or in sandesh.php.',
    ];
    $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    return @file_put_contents(CONFIG_FILE, $json, LOCK_EX) !== false;
}

function readLiveClasses(): array {
    if (!is_file(LIVE_CLASSES_FILE)) return [];
    $classes = json_decode((string)file_get_contents(LIVE_CLASSES_FILE), true);
    if (!is_array($classes) || array_values($classes) !== $classes) {
        throw new RuntimeException('Could not read the existing class schedule.');
    }
    return $classes;
}

function parseLiveClassTime(string $value): int {
    $time = DateTimeImmutable::createFromFormat('!Y-m-d\TH:i', $value, new DateTimeZone('Asia/Kolkata'));
    if (!$time || $time->format('Y-m-d\TH:i') !== $value || $time->getTimestamp() < 0) {
        throw new RuntimeException('Enter a valid class date and time in IST.');
    }
    return $time->getTimestamp() * 1000;
}

function formatLiveClassTime(int $time): string {
    return (new DateTimeImmutable('@' . intdiv($time, 1000)))
        ->setTimezone(new DateTimeZone('Asia/Kolkata'))->format('Y-m-d\TH:i');
}

function updateLiveClasses(string $id, ?array $entry): void {
    $lock = fopen(LIVE_CLASSES_FILE . '.lock', 'c');
    if (!$lock) throw new RuntimeException('Could not open the class schedule for editing.');
    $temp = false;
    try {
        if (!flock($lock, LOCK_EX)) throw new RuntimeException('Could not lock the class schedule.');
        $classes = array_column(readLiveClasses(), null, 'id');
        if ($id !== '' && !isset($classes[$id])) throw new RuntimeException('This class is no longer in the schedule.');
        if ($entry === null) {
            unset($classes[$id]);
        } else {
            $id = $id !== '' ? $id : bin2hex(random_bytes(12));
            $classes[$id] = ['id' => $id] + $entry;
        }
        usort($classes, static fn($a, $b) => $a['start'] <=> $b['start']);
        $json = json_encode($classes, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        $temp = tempnam(__DIR__, '.live-classes-');
        if ($temp === false || file_put_contents($temp, $json) !== strlen($json)
            || !chmod($temp, 0644) || !rename($temp, LIVE_CLASSES_FILE)) {
            throw new RuntimeException('Could not save the class schedule. Check server folder permissions.');
        }
    } finally {
        if ($temp !== false && is_file($temp)) unlink($temp);
        fclose($lock);
    }
}

/**
 * Universal Lesson File Parser
 * Supports: JSON (.json), CSV (.csv with UTF-8 BOM or standard), and Excel HTML Spreadsheet (.xls)
 * Flawlessly preserves Kannada (ಕನ್ನಡ) & Telugu (తెలుగు) scripts.
 */
function parseLessonsFromFile(string $filePath, string $originalName = ''): array {
    if (!file_exists($filePath) || filesize($filePath) === 0) {
        return [];
    }
    $raw = (string)@file_get_contents($filePath);
    // Strip UTF-8 BOM if present
    if (str_starts_with($raw, "\xEF\xBB\xBF")) {
        $raw = substr($raw, 3);
    }
    $trimmed = trim($raw);

    // 1. JSON Format Check
    if (str_starts_with($trimmed, '{') || str_starts_with($trimmed, '[')) {
        $decoded = json_decode($trimmed, true);
        if (is_array($decoded)) {
            $list = [];
            if (isset($decoded['lessons']) && is_array($decoded['lessons'])) {
                $list = $decoded['lessons'];
            } elseif (array_is_list($decoded)) {
                $list = $decoded;
            }
            $parsed = [];
            foreach ($list as $item) {
                if (!is_array($item)) continue;
                $title = trim((string)($item['title'] ?? ''));
                $videoInput = trim((string)($item['videoUrl'] ?? $item['videoId'] ?? ''));
                $videoId = extractYoutubeId($videoInput);
                if ($title === '' || $videoId === '') continue;

                $playlist = trim((string)($item['playlist'] ?? 'Vedic Astrology Lessons'));
                $pdfLink = trim((string)($item['pdfLink'] ?? ''));
                $docxUrl = trim((string)($item['docxUrl'] ?? $item['docx'] ?? ''));
                $url = trim((string)($item['url'] ?? $item['linkUrl'] ?? ''));
                $status = (strtoupper(trim((string)($item['status'] ?? 'ON'))) === 'OFF') ? 'OFF' : 'ON';
                $id = trim((string)($item['id'] ?? "{$playlist}_{$videoId}"));

                $parsed[] = [
                    'id' => $id,
                    'playlist' => $playlist,
                    'title' => $title,
                    'videoUrl' => "https://www.youtube.com/watch?v={$videoId}",
                    'pdfLink' => $pdfLink,
                    'docxUrl' => $docxUrl,
                    'url' => $url,
                    'thumbnail' => "https://img.youtube.com/vi/{$videoId}/mqdefault.jpg",
                    'status' => $status,
                ];
            }
            if (!empty($parsed)) {
                return $parsed;
            }
        }
    }

    // 2. HTML Table Check (.xls exported spreadsheet or HTML table)
    if (stripos($trimmed, '<table') !== false && stripos($trimmed, '<tr') !== false) {
        $doc = new DOMDocument();
        @$doc->loadHTML('<?xml encoding="UTF-8">' . $raw);
        $trList = $doc->getElementsByTagName('tr');
        if ($trList->length > 0) {
            $headerMap = [];
            $isFirst = true;
            $parsed = [];

            foreach ($trList as $tr) {
                $cells = [];
                foreach ($tr->childNodes as $child) {
                    if ($child->nodeName === 'th' || $child->nodeName === 'td') {
                        $cells[] = trim($child->textContent);
                    }
                }
                if (empty($cells)) continue;

                if ($isFirst) {
                    $isFirst = false;
                    foreach ($cells as $idx => $val) {
                        $clean = mb_strtolower($val);
                        if (str_contains($clean, 'course') || str_contains($clean, 'playlist')) {
                            $headerMap['playlist'] = $idx;
                        } elseif (str_contains($clean, 'title') || str_contains($clean, 'lesson')) {
                            $headerMap['title'] = $idx;
                        } elseif (str_contains($clean, 'url') || str_contains($clean, 'youtube') || str_contains($clean, 'video')) {
                            if (!isset($headerMap['videoUrl'])) $headerMap['videoUrl'] = $idx;
                        } elseif (str_contains($clean, 'pdf') || str_contains($clean, 'notes')) {
                            $headerMap['pdfLink'] = $idx;
                        } elseif (str_contains($clean, 'status')) {
                            $headerMap['status'] = $idx;
                        }
                    }
                    continue;
                }

                $playlist = $cells[$headerMap['playlist'] ?? 0] ?? '';
                $title = $cells[$headerMap['title'] ?? 1] ?? '';
                $videoInput = $cells[$headerMap['videoUrl'] ?? 2] ?? '';
                $pdfLink = $cells[$headerMap['pdfLink'] ?? 4] ?? '';
                $status = strtoupper($cells[$headerMap['status'] ?? 5] ?? 'ON');
                if ($status !== 'OFF') $status = 'ON';

                $videoId = extractYoutubeId($videoInput);
                if ($title !== '' && $videoId !== '') {
                    $playlistName = $playlist ?: 'Vedic Astrology Lessons';
                    $parsed[] = [
                        'id' => "{$playlistName}_{$videoId}",
                        'playlist' => $playlistName,
                        'title' => $title,
                        'videoUrl' => "https://www.youtube.com/watch?v={$videoId}",
                        'pdfLink' => $pdfLink,
                        'thumbnail' => "https://img.youtube.com/vi/{$videoId}/mqdefault.jpg",
                        'status' => $status,
                    ];
                }
            }
            if (!empty($parsed)) {
                return $parsed;
            }
        }
    }

    // 3. CSV Check (Comma or Semicolon Separated with UTF-8 BOM handling)
    $handle = fopen($filePath, 'r');
    if ($handle !== false) {
        $firstLine = fgets($handle);
        if ($firstLine !== false) {
            if (str_starts_with($firstLine, "\xEF\xBB\xBF")) {
                $firstLine = substr($firstLine, 3);
            }
            $delimiter = (substr_count($firstLine, ';') > substr_count($firstLine, ',')) ? ';' : ',';

            $tempFile = tmpfile();
            fwrite($tempFile, $firstLine);
            while (!feof($handle)) {
                $buf = fread($handle, 8192);
                if ($buf !== false) fwrite($tempFile, $buf);
            }
            fclose($handle);
            rewind($tempFile);

            $headerMap = [];
            $isFirst = true;
            $parsed = [];

            while (($data = fgetcsv($tempFile, 0, $delimiter)) !== false) {
                if (empty($data) || (count($data) === 1 && $data[0] === null)) continue;

                if ($isFirst) {
                    $isFirst = false;
                    $hasKeyword = false;
                    foreach ($data as $colIdx => $colVal) {
                        $clean = mb_strtolower(trim((string)$colVal));
                        if (str_contains($clean, 'course') || str_contains($clean, 'playlist') || str_contains($clean, 'category')) {
                            $headerMap['playlist'] = $colIdx;
                            $hasKeyword = true;
                        } elseif (str_contains($clean, 'title') || str_contains($clean, 'name') || str_contains($clean, 'lesson')) {
                            $headerMap['title'] = $colIdx;
                            $hasKeyword = true;
                        } elseif (str_contains($clean, 'url') || str_contains($clean, 'video') || str_contains($clean, 'youtube') || str_contains($clean, 'link')) {
                            if (!isset($headerMap['videoUrl'])) {
                                $headerMap['videoUrl'] = $colIdx;
                                $hasKeyword = true;
                            }
                        } elseif (str_contains($clean, 'pdf') || str_contains($clean, 'notes')) {
                            $headerMap['pdfLink'] = $colIdx;
                            $hasKeyword = true;
                        } elseif (str_contains($clean, 'status')) {
                            $headerMap['status'] = $colIdx;
                            $hasKeyword = true;
                        }
                    }
                    if ($hasKeyword) {
                        continue;
                    } else {
                        $headerMap = ['playlist' => 0, 'title' => 1, 'videoUrl' => 2, 'videoId' => 3, 'pdfLink' => 4, 'status' => 5];
                    }
                }

                $playlist = trim((string)($data[$headerMap['playlist'] ?? 0] ?? ''));
                $title = trim((string)($data[$headerMap['title'] ?? 1] ?? ''));
                $videoInput = trim((string)($data[$headerMap['videoUrl'] ?? 2] ?? ''));
                if (empty($videoInput) && isset($headerMap['videoId'])) {
                    $videoInput = trim((string)($data[$headerMap['videoId']] ?? ''));
                }
                $pdfLink = trim((string)($data[$headerMap['pdfLink'] ?? 4] ?? ''));
                $status = strtoupper(trim((string)($data[$headerMap['status'] ?? 5] ?? 'ON')));
                if ($status !== 'OFF') $status = 'ON';

                $videoId = extractYoutubeId($videoInput);
                if ($title !== '' && $videoId !== '') {
                    $playlistName = $playlist ?: 'Vedic Astrology Lessons';
                    $parsed[] = [
                        'id' => "{$playlistName}_{$videoId}",
                        'playlist' => $playlistName,
                        'title' => $title,
                        'videoUrl' => "https://www.youtube.com/watch?v={$videoId}",
                        'pdfLink' => $pdfLink,
                        'thumbnail' => "https://img.youtube.com/vi/{$videoId}/mqdefault.jpg",
                        'status' => $status,
                    ];
                }
            }
            fclose($tempFile);
            return $parsed;
        }
        fclose($handle);
    }

    return [];
}

// -----------------------------------------------------------------------------
// ACTION DISPATCHER
// -----------------------------------------------------------------------------

$alert = null;
$alertType = 'info';

$adminTabs = ['notices', 'epata', 'live-classes', 'backup'];
$activeTab = in_array($_GET['tab'] ?? '', $adminTabs, true)
    ? $_GET['tab'] 
    : (in_array($_POST['active_tab'] ?? '', $adminTabs, true) ? $_POST['active_tab'] : 'notices');

// 1. Logout
if (isset($_GET['action']) && $_GET['action'] === 'logout') {
    session_unset();
    session_destroy();
    header('Location: ' . $_SERVER['PHP_SELF'] . '?msg=logged_out');
    exit;
}

// 2. Download & Export Data (Lessons & Notices in JSON, Excel .xls, CSV)
if (isset($_GET['action'])) {
    if ($_GET['action'] === 'download_notices') {
        if (empty($_SESSION['logged_in'])) die('Unauthorized');
        if (file_exists(BROADCAST_FILE)) {
            header('Content-Type: application/json; charset=utf-8');
            header('Content-Disposition: attachment; filename="broadcast_backup_' . date('Y-m-d') . '.json"');
            readfile(BROADCAST_FILE);
            exit;
        }
    }

    if ($_GET['action'] === 'download_lessons') {
        if (empty($_SESSION['logged_in'])) die('Unauthorized');
        if (file_exists(LESSONS_FILE)) {
            header('Content-Type: application/json; charset=utf-8');
            header('Content-Disposition: attachment; filename="lessons_backup_' . date('Y-m-d') . '.json"');
            readfile(LESSONS_FILE);
            exit;
        }
    }

    if ($_GET['action'] === 'export_lessons_csv') {
        if (empty($_SESSION['logged_in'])) die('Unauthorized');
        $allLessons = readLessons();
        $filename = 'epata_lessons_' . date('Y-m-d') . '.csv';

        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        header('Cache-Control: max-age=0, no-cache, no-store, must-revalidate');
        header('Pragma: public');

        // Output UTF-8 BOM so Microsoft Excel cleanly renders Kannada & Telugu scripts
        echo "\xEF\xBB\xBF";
        $out = fopen('php://output', 'w');
        fputcsv($out, ['Course / Playlist', 'Lesson Title', 'YouTube URL', 'Video ID', 'Study Notes (PDF Link)', 'Status']);

        foreach ($allLessons as $l) {
            $vid = $l['videoId'] ?? '';
            $vurl = $l['videoUrl'] ?? ($vid ? "https://www.youtube.com/watch?v={$vid}" : "");
            fputcsv($out, [
                $l['playlist'] ?? '',
                $l['title'] ?? '',
                $vurl,
                $vid,
                $l['pdfLink'] ?? '',
                ($l['status'] ?? 'ON') === 'OFF' ? 'OFF' : 'ON',
            ]);
        }
        fclose($out);
        exit;
    }

    if ($_GET['action'] === 'export_lessons_excel') {
        if (empty($_SESSION['logged_in'])) die('Unauthorized');
        $allLessons = readLessons();
        $filename = 'epata_lessons_' . date('Y-m-d') . '.xls';

        header('Content-Type: application/vnd.ms-excel; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        header('Cache-Control: max-age=0, no-cache, no-store, must-revalidate');
        header('Pragma: public');

        // Output UTF-8 BOM + HTML Excel Spreadsheet
        echo "\xEF\xBB\xBF";
        echo '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">';
        echo '<head>';
        echo '<meta http-equiv="Content-Type" content="text/html; charset=utf-8" />';
        echo '<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>e-PATA Lessons</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->';
        echo '<style>
            body { font-family: "Segoe UI", Arial, sans-serif; }
            table { border-collapse: collapse; width: 100%; }
            th { background-color: #1e293b; color: #f59e0b; font-weight: bold; border: 1px solid #475569; padding: 10px 14px; text-align: left; }
            td { border: 1px solid #cbd5e1; padding: 8px 12px; font-size: 13px; vertical-align: middle; }
            tr:nth-child(even) td { background-color: #f8fafc; }
            .tag-course { font-weight: bold; color: #b45309; }
            .tag-on { color: #15803d; font-weight: bold; }
            .tag-off { color: #b91c1c; font-weight: bold; }
        </style>';
        echo '</head>';
        echo '<body>';
        echo '<table>';
        echo '<thead>';
        echo '<tr>';
        echo '<th>Course / Playlist</th>';
        echo '<th>Lesson Title</th>';
        echo '<th>YouTube URL</th>';
        echo '<th>Video ID</th>';
        echo '<th>Study Notes (PDF Link)</th>';
        echo '<th>Status</th>';
        echo '</tr>';
        echo '</thead>';
        echo '<tbody>';

        foreach ($allLessons as $l) {
            $playlist = htmlspecialchars($l['playlist'] ?? '', ENT_QUOTES, 'UTF-8');
            $title = htmlspecialchars($l['title'] ?? '', ENT_QUOTES, 'UTF-8');
            $videoId = htmlspecialchars($l['videoId'] ?? '', ENT_QUOTES, 'UTF-8');
            $videoUrl = htmlspecialchars($l['videoUrl'] ?? ($videoId ? "https://www.youtube.com/watch?v={$videoId}" : ""), ENT_QUOTES, 'UTF-8');
            $pdfLink = htmlspecialchars($l['pdfLink'] ?? '', ENT_QUOTES, 'UTF-8');
            $status = ($l['status'] ?? 'ON') === 'OFF' ? 'OFF' : 'ON';
            $statusClass = $status === 'ON' ? 'tag-on' : 'tag-off';

            echo '<tr>';
            echo '<td class="tag-course">' . $playlist . '</td>';
            echo '<td>' . $title . '</td>';
            echo '<td><a href="' . $videoUrl . '">' . $videoUrl . '</a></td>';
            echo '<td>' . $videoId . '</td>';
            echo '<td>' . ($pdfLink ? '<a href="' . $pdfLink . '">' . $pdfLink . '</a>' : '') . '</td>';
            echo '<td class="' . $statusClass . '">' . $status . '</td>';
            echo '</tr>';
        }

        echo '</tbody>';
        echo '</table>';
        echo '</body>';
        echo '</html>';
        exit;
    }
}

// 3. Login Submit
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['login_submit'])) {
    if (!empty($_POST['admin_bot_trap'])) {
        sleep(2);
        exit('Access denied.');
    }

    if (isLockedOut()) {
        $remaining = ceil(($_SESSION['lockout_until'] - time()) / 60);
        $alert = "Too many failed attempts. Locked out for {$remaining} more minute(s).";
        $alertType = 'danger';
    } else {
        $password = $_POST['password'] ?? '';
        $inputHash = hash('sha256', $password);

        if (hash_equals(ADMIN_PASSWORD_HASH, $inputHash)) {
            session_regenerate_id(true);
            $_SESSION['logged_in'] = true;
            $_SESSION['last_activity'] = time();
            resetFailedLogins();
            header('Location: ' . $_SERVER['PHP_SELF'] . '?tab=' . $activeTab);
            exit;
        } else {
            recordFailedLogin();
            $attemptsLeft = MAX_LOGIN_ATTEMPTS - ($_SESSION['failed_attempts'] ?? 0);
            $alert = "Invalid administrator password. Attempts remaining: {$attemptsLeft}";
            $alertType = 'danger';
        }
    }
}

// -----------------------------------------------------------------------------
// LIVE CLASS SCHEDULE AND BROADCAST NOTICES
// -----------------------------------------------------------------------------

if ($_SERVER['REQUEST_METHOD'] === 'POST' && (isset($_POST['save_live_class']) || isset($_POST['delete_live_class']))) {
    $activeTab = 'live-classes';
    if (empty($_SESSION['logged_in'])) die('Unauthorized');
    try {
        if (!verifyCsrfToken($_POST['csrf_token'] ?? null)) {
            throw new RuntimeException('Security token validation failed. Please retry.');
        }
        $id = trim((string)($_POST['class_id'] ?? ''));
        if (isset($_POST['delete_live_class'])) {
            if ($id === '') throw new RuntimeException('Select a class to remove.');
            updateLiveClasses($id, null);
        } else {
            $title = trim((string)($_POST['class_title'] ?? ''));
            $meetUrl = trim((string)($_POST['meet_url'] ?? ''));
            if ($title === '') throw new RuntimeException('Enter the class title.');
            if (!preg_match('~\Ahttps://meet\.google\.com/(?:[a-z]{3}-[a-z]{4}-[a-z]{3}|lookup/[a-z0-9_-]+)(?:\?[^\s#]*)?\z~i', $meetUrl)) {
                throw new RuntimeException('Enter a Google Meet joining link.');
            }
            $start = parseLiveClassTime((string)($_POST['class_start'] ?? ''));
            $end = parseLiveClassTime((string)($_POST['class_end'] ?? ''));
            if ($end <= $start) throw new RuntimeException('The class must end after it starts.');
            updateLiveClasses($id, ['title' => $title, 'start' => $start, 'end' => $end, 'meetUrl' => $meetUrl]);
        }
        header('Location: ' . $_SERVER['PHP_SELF'] . '?tab=live-classes&msg=schedule_saved');
        exit;
    } catch (RuntimeException $error) {
        $alert = $error->getMessage();
        $alertType = 'danger';
    } catch (JsonException $error) {
        $alert = 'Could not encode the class schedule.';
        $alertType = 'danger';
    }
}

// 4. Post New Notice
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['create_notice'])) {
    $activeTab = 'notices';
    if (empty($_SESSION['logged_in'])) die('Unauthorized');
    
    if (!verifyCsrfToken($_POST['csrf_token'] ?? null)) {
        $alert = "Security token validation failed (CSRF). Please retry.";
        $alertType = 'danger';
    } else {
        $title = trim($_POST['title'] ?? '');
        $message = trim($_POST['message'] ?? '');
        $priority = in_array($_POST['priority'] ?? '', ['normal', 'important', 'urgent'], true) ? $_POST['priority'] : 'normal';
        $author = trim($_POST['author'] ?? 'Srikanth Dharmavaram (Vaiswanara)');
        $link = trim($_POST['link'] ?? '');
        $linkText = trim($_POST['link_text'] ?? '');
        $date = trim($_POST['date'] ?? date('Y-m-d'));
        $endDate = trim($_POST['end_date'] ?? '');

        if ($title === '' || $message === '') {
            $alert = "Title and Message content are required.";
            $alertType = 'danger';
        } else {
            $notices = [];
            if (file_exists(BROADCAST_FILE)) {
                $raw = (string)file_get_contents(BROADCAST_FILE);
                $decoded = json_decode($raw, true);
                if (is_array($decoded)) $notices = $decoded;
            }

            $id = 'notice-' . date('Ymd-His') . '-' . substr(bin2hex(random_bytes(3)), 0, 4);
            $newNotice = [
                'id' => $id,
                'date' => $date ?: date('Y-m-d'),
                'title' => $title,
                'priority' => $priority,
                'message' => $message,
                'author' => $author ?: 'Srikanth Dharmavaram (Vaiswanara)',
            ];
            if ($link !== '') {
                $newNotice['link'] = $link;
                $newNotice['linkText'] = $linkText ?: 'Open Attached Link';
            }
            if ($endDate !== '') {
                $newNotice['endDate'] = $endDate;
            }

            array_unshift($notices, $newNotice);
            if (count($notices) > 50) {
                $notices = array_slice($notices, 0, 50);
            }

            if (file_put_contents(BROADCAST_FILE, json_encode($notices, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), LOCK_EX) !== false) {
                $alert = "✓ Announcement broadcasted successfully! Students will receive it immediately.";
                $alertType = 'success';
            } else {
                $alert = "Failed to write to broadcast.json. Please check server folder write permissions.";
                $alertType = 'danger';
            }
        }
    }
}

// 5. Delete Notice
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['delete_notice'])) {
    $activeTab = 'notices';
    if (empty($_SESSION['logged_in'])) die('Unauthorized');

    if (!verifyCsrfToken($_POST['csrf_token'] ?? null)) {
        $alert = "Security token validation failed (CSRF).";
        $alertType = 'danger';
    } else {
        $deleteId = $_POST['notice_id'] ?? '';
        if (file_exists(BROADCAST_FILE)) {
            $raw = (string)file_get_contents(BROADCAST_FILE);
            $notices = json_decode($raw, true);
            if (is_array($notices)) {
                $filtered = array_values(array_filter($notices, fn($n) => is_array($n) && ($n['id'] ?? '') !== $deleteId));
                file_put_contents(BROADCAST_FILE, json_encode($filtered, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), LOCK_EX);
                $alert = "✓ Notice deleted successfully.";
                $alertType = 'success';
            }
        }
    }
}

// -----------------------------------------------------------------------------
// e-PATA LESSONS ACTIONS
// -----------------------------------------------------------------------------

// 6. Create or Update Lesson
if ($_SERVER['REQUEST_METHOD'] === 'POST' && (isset($_POST['save_lesson']))) {
    $activeTab = 'epata';
    if (empty($_SESSION['logged_in'])) die('Unauthorized');

    if (!verifyCsrfToken($_POST['csrf_token'] ?? null)) {
        $alert = "Security token validation failed (CSRF). Please retry.";
        $alertType = 'danger';
    } else {
        $editMode = !empty($_POST['is_edit']);
        $originalId = trim($_POST['original_id'] ?? '');

        // Determine playlist
        $playlistChoice = trim($_POST['playlist_choice'] ?? '');
        $customPlaylist = trim($_POST['custom_playlist'] ?? '');
        $playlist = ($playlistChoice === '__NEW__' || empty($playlistChoice)) ? $customPlaylist : $playlistChoice;

        $title = trim($_POST['lesson_title'] ?? '');
        $videoInput = trim($_POST['video_input'] ?? '');
        $pdfLink = trim($_POST['pdf_link'] ?? '');
        $docxUrl = trim($_POST['docx_url'] ?? '');
        $url = trim($_POST['url'] ?? '');
        $status = ($_POST['status'] ?? 'ON') === 'OFF' ? 'OFF' : 'ON';
        $position = $_POST['position'] ?? 'end'; // 'start' or 'end'

        $videoId = extractYoutubeId($videoInput);
        $videoUrl = $videoId ? "https://www.youtube.com/watch?v={$videoId}" : "";
        $thumbnail = $videoId ? "https://img.youtube.com/vi/{$videoId}/mqdefault.jpg" : "";

        if ($playlist === '') {
            $alert = "Course / Playlist name is required.";
            $alertType = 'danger';
        } elseif ($title === '') {
            $alert = "Lesson Title is required.";
            $alertType = 'danger';
        } elseif ($videoId === '') {
            $alert = "A valid YouTube Video URL or Video ID is required.";
            $alertType = 'danger';
        } else {
            $allLessons = readLessons();
            $lessonId = $editMode && $originalId ? $originalId : "{$playlist}_{$videoId}";

            $lessonRecord = [
                'id' => $lessonId,
                'playlist' => $playlist,
                'title' => $title,
                'videoUrl' => $videoUrl,
                'pdfLink' => $pdfLink,
                'docxUrl' => $docxUrl,
                'url' => $url,
                'thumbnail' => $thumbnail,
                'status' => $status,
            ];

            if ($editMode) {
                $found = false;
                foreach ($allLessons as $idx => $l) {
                    if (($l['id'] ?? '') === $originalId) {
                        $allLessons[$idx] = $lessonRecord;
                        $found = true;
                        break;
                    }
                }
                if (!$found) {
                    $allLessons[] = $lessonRecord;
                }
                $alert = "✓ Lesson \"{$title}\" updated successfully!";
            } else {
                if ($position === 'start') {
                    array_unshift($allLessons, $lessonRecord);
                } else {
                    $allLessons[] = $lessonRecord;
                }
                $alert = "✓ New lesson \"{$title}\" added to {$playlist} successfully!";
            }

            if (saveLessons($allLessons)) {
                $alertType = 'success';
            } else {
                $alert = "Failed to write to lessons.json. Please check server folder write permissions.";
                $alertType = 'danger';
            }
        }
    }
}

// 7. Delete Lesson
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['delete_lesson'])) {
    $activeTab = 'epata';
    if (empty($_SESSION['logged_in'])) die('Unauthorized');

    if (!verifyCsrfToken($_POST['csrf_token'] ?? null)) {
        $alert = "Security token validation failed (CSRF).";
        $alertType = 'danger';
    } else {
        $deleteLessonId = trim($_POST['lesson_id'] ?? '');
        $allLessons = readLessons();
        $filtered = array_values(array_filter($allLessons, fn($l) => ($l['id'] ?? '') !== $deleteLessonId));

        if (saveLessons($filtered)) {
            $alert = "✓ Lesson deleted successfully.";
            $alertType = 'success';
        } else {
            $alert = "Failed to update lessons.json.";
            $alertType = 'danger';
        }
    }
}

// 8. Toggle Lesson Status (ON / OFF)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['toggle_status'])) {
    $activeTab = 'epata';
    if (empty($_SESSION['logged_in'])) die('Unauthorized');

    if (!verifyCsrfToken($_POST['csrf_token'] ?? null)) {
        $alert = "Security token validation failed (CSRF).";
        $alertType = 'danger';
    } else {
        $toggleId = trim($_POST['lesson_id'] ?? '');
        $allLessons = readLessons();
        $newStatus = 'ON';
        foreach ($allLessons as $idx => $l) {
            if (($l['id'] ?? '') === $toggleId) {
                $newStatus = ($l['status'] ?? 'ON') === 'ON' ? 'OFF' : 'ON';
                $allLessons[$idx]['status'] = $newStatus;
                break;
            }
        }
        if (saveLessons($allLessons)) {
            $alert = "✓ Lesson status toggled to {$newStatus}.";
            $alertType = 'success';
        } else {
            $alert = "Failed to update status.";
            $alertType = 'danger';
        }
    }
}

// 9. Reorder Lesson Position (Up or Down within Playlist)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['move_lesson'])) {
    $activeTab = 'epata';
    if (empty($_SESSION['logged_in'])) die('Unauthorized');

    if (!verifyCsrfToken($_POST['csrf_token'] ?? null)) {
        $alert = "Security token validation failed (CSRF).";
        $alertType = 'danger';
    } else {
        $targetId = trim($_POST['lesson_id'] ?? '');
        $direction = $_POST['direction'] ?? 'up';
        $allLessons = readLessons();

        $targetIndex = -1;
        foreach ($allLessons as $idx => $l) {
            if (($l['id'] ?? '') === $targetId) {
                $targetIndex = $idx;
                break;
            }
        }

        if ($targetIndex !== -1) {
            $playlist = $allLessons[$targetIndex]['playlist'] ?? '';
            $swapIndex = -1;

            if ($direction === 'up') {
                for ($i = $targetIndex - 1; $i >= 0; $i--) {
                    if (($allLessons[$i]['playlist'] ?? '') === $playlist) {
                        $swapIndex = $i;
                        break;
                    }
                }
            } elseif ($direction === 'down') {
                for ($i = $targetIndex + 1; $i < count($allLessons); $i++) {
                    if (($allLessons[$i]['playlist'] ?? '') === $playlist) {
                        $swapIndex = $i;
                        break;
                    }
                }
            }

            if ($swapIndex !== -1) {
                $temp = $allLessons[$targetIndex];
                $allLessons[$targetIndex] = $allLessons[$swapIndex];
                $allLessons[$swapIndex] = $temp;

                if (saveLessons($allLessons)) {
                    $alert = "✓ Moved position for \"" . sanitize($temp['title'] ?? '') . "\" " . ($direction === 'up' ? 'UP ⬆️' : 'DOWN ⬇️') . ".";
                    $alertType = 'success';
                } else {
                    $alert = "Failed to update lessons.json.";
                    $alertType = 'danger';
                }
            } else {
                $alert = "Lesson is already at the " . ($direction === 'up' ? 'top' : 'bottom') . " of this course.";
                $alertType = 'info';
            }
        }
    }
}

// 10. Bulk Import Lessons (CSV, Excel .xls, JSON)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['import_lessons_submit'])) {
    $activeTab = 'backup';
    if (empty($_SESSION['logged_in'])) die('Unauthorized');

    if (!verifyCsrfToken($_POST['csrf_token'] ?? null)) {
        $alert = "Security token validation failed (CSRF). Please retry.";
        $alertType = 'danger';
    } elseif (empty($_FILES['import_file']) || $_FILES['import_file']['error'] !== UPLOAD_ERR_OK) {
        $alert = "Please choose a valid .csv, .xls, or .json file to import.";
        $alertType = 'danger';
    } else {
        $tmpPath = $_FILES['import_file']['tmp_name'];
        $origName = $_FILES['import_file']['name'];
        $importMode = in_array($_POST['import_mode'] ?? '', ['merge', 'replace'], true) ? $_POST['import_mode'] : 'merge';

        $importedLessons = parseLessonsFromFile($tmpPath, $origName);

        if (empty($importedLessons)) {
            $alert = "No valid lessons could be extracted from the uploaded file. Please ensure it has Lesson Title and YouTube URLs/IDs.";
            $alertType = 'danger';
        } else {
            $currentLessons = readLessons();

            if ($importMode === 'replace') {
                // Save an automatic safety backup before replacing
                $safetyBackup = __DIR__ . '/lessons_backup_before_import.json';
                @file_put_contents($safetyBackup, json_encode(['lessons' => $currentLessons], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), LOCK_EX);

                if (saveLessons($importedLessons)) {
                    $alert = "✓ Full Replace Successful! Replaced catalog with " . count($importedLessons) . " lessons. (Auto-backup saved before replace).";
                    $alertType = 'success';
                } else {
                    $alert = "Failed to write imported lessons to lessons.json.";
                    $alertType = 'danger';
                }
            } else {
                // Merge Mode: Update matching, append new
                $updatedCount = 0;
                $addedCount = 0;

                $indexById = [];
                foreach ($currentLessons as $idx => $l) {
                    $idKey = $l['id'] ?? '';
                    if ($idKey !== '') $indexById[$idKey] = $idx;
                    $altKey = ($l['playlist'] ?? '') . '__' . ($l['videoId'] ?? '');
                    if ($altKey !== '__') $indexById[$altKey] = $idx;
                }

                foreach ($importedLessons as $newLesson) {
                    $idKey = $newLesson['id'] ?? '';
                    $altKey = ($newLesson['playlist'] ?? '') . '__' . ($newLesson['videoId'] ?? '');

                    $targetIdx = $indexById[$idKey] ?? ($indexById[$altKey] ?? null);

                    if ($targetIdx !== null && isset($currentLessons[$targetIdx])) {
                        // Update existing lesson fields
                        $currentLessons[$targetIdx]['title'] = $newLesson['title'];
                        $currentLessons[$targetIdx]['playlist'] = $newLesson['playlist'];
                        $currentLessons[$targetIdx]['videoUrl'] = $newLesson['videoUrl'];
                        if (!empty($newLesson['pdfLink'])) {
                            $currentLessons[$targetIdx]['pdfLink'] = $newLesson['pdfLink'];
                        }
                        if (!empty($newLesson['docxUrl'])) {
                            $currentLessons[$targetIdx]['docxUrl'] = $newLesson['docxUrl'];
                        }
                        if (!empty($newLesson['url'])) {
                            $currentLessons[$targetIdx]['url'] = $newLesson['url'];
                        }
                        $currentLessons[$targetIdx]['status'] = $newLesson['status'];
                        $currentLessons[$targetIdx]['thumbnail'] = $newLesson['thumbnail'];
                        $updatedCount++;
                    } else {
                        // Append as new lesson
                        $currentLessons[] = $newLesson;
                        $newIdx = count($currentLessons) - 1;
                        if ($idKey !== '') $indexById[$idKey] = $newIdx;
                        if ($altKey !== '__') $indexById[$altKey] = $newIdx;
                        $addedCount++;
                    }
                }

                if (saveLessons($currentLessons)) {
                    $alert = "✓ Merge Import Successful! {$updatedCount} existing lessons updated, {$addedCount} new lessons added. Total catalog: " . count($currentLessons) . " lessons.";
                    $alertType = 'success';
                } else {
                    $alert = "Failed to save merged lessons to lessons.json.";
                    $alertType = 'danger';
                }
            }
        }
    }
}

// 11. Restore / Import Broadcast Notices (JSON)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['import_notices_submit'])) {
    $activeTab = 'backup';
    if (empty($_SESSION['logged_in'])) die('Unauthorized');

    if (!verifyCsrfToken($_POST['csrf_token'] ?? null)) {
        $alert = "Security token validation failed (CSRF). Please retry.";
        $alertType = 'danger';
    } elseif (empty($_FILES['notices_file']) || $_FILES['notices_file']['error'] !== UPLOAD_ERR_OK) {
        $alert = "Please choose a valid broadcast.json file to restore.";
        $alertType = 'danger';
    } else {
        $raw = (string)@file_get_contents($_FILES['notices_file']['tmp_name']);
        if (str_starts_with($raw, "\xEF\xBB\xBF")) $raw = substr($raw, 3);
        $decoded = json_decode($raw, true);

        if (!is_array($decoded)) {
            $alert = "Uploaded file is not a valid JSON array of notices.";
            $alertType = 'danger';
        } else {
            // Safety backup
            if (file_exists(BROADCAST_FILE)) {
                @copy(BROADCAST_FILE, __DIR__ . '/broadcast_backup_before_import.json');
            }
            if (@file_put_contents(BROADCAST_FILE, json_encode($decoded, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), LOCK_EX) !== false) {
                $alert = "✓ Notices restored successfully! (" . count($decoded) . " notices loaded, safety backup created).";
                $alertType = 'success';
            } else {
                $alert = "Failed to write to broadcast.json.";
                $alertType = 'danger';
            }
        }
    }
}

// 12. Save Server config.json Runtime Feed Settings
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['save_server_config'])) {
    $activeTab = 'backup';
    if (empty($_SESSION['logged_in'])) die('Unauthorized');

    if (!verifyCsrfToken($_POST['csrf_token'] ?? null)) {
        $alert = "Security token validation failed (CSRF).";
        $alertType = 'danger';
    } else {
        $bUrl = trim($_POST['broadcast_feed_url'] ?? '');
        $lUrl = trim($_POST['lessons_feed_url'] ?? '');
        if (saveServerConfig($bUrl, $lUrl)) {
            $alert = "✓ Server config.json updated successfully! Student applications will pull from these URLs.";
            $alertType = 'success';
        } else {
            $alert = "Failed to write to config.json. Please check folder write permissions.";
            $alertType = 'danger';
        }
    }
}

// Load data for display
$currentNotices = [];
if (!empty($_SESSION['logged_in']) && file_exists(BROADCAST_FILE)) {
    $raw = (string)file_get_contents(BROADCAST_FILE);
    $decoded = json_decode($raw, true);
    if (is_array($decoded)) $currentNotices = $decoded;
}

$serverConfig = readServerConfig();

$allLessons = [];
$uniquePlaylists = [];
if (!empty($_SESSION['logged_in'])) {
    $allLessons = readLessons();
    $uniquePlaylists = array_values(array_unique(array_filter(array_map(fn($l) => $l['playlist'] ?? '', $allLessons))));
}

// Edit Lesson Lookup if edit action requested
$editingLesson = null;
if (!empty($_SESSION['logged_in']) && ($activeTab === 'epata') && isset($_GET['edit_id'])) {
    $targetId = trim($_GET['edit_id']);
    foreach ($allLessons as $l) {
        if (($l['id'] ?? '') === $targetId) {
            $editingLesson = $l;
            break;
        }
    }
}

// Filtered Lessons for Display
$filterPlaylist = $_GET['filter_playlist'] ?? '';
$searchQuery = trim($_GET['q'] ?? '');
$sortOrder = in_array($_GET['sort'] ?? '', ['asc', 'desc'], true) ? $_GET['sort'] : 'asc';

$displayLessons = array_values(array_filter($allLessons, function($l) use ($filterPlaylist, $searchQuery) {
    if ($filterPlaylist !== '' && ($l['playlist'] ?? '') !== $filterPlaylist) {
        return false;
    }
    if ($searchQuery !== '') {
        $q = mb_strtolower($searchQuery);
        $title = mb_strtolower($l['title'] ?? '');
        $vid = mb_strtolower($l['videoId'] ?? '');
        $id = mb_strtolower($l['id'] ?? '');
        if (!str_contains($title, $q) && !str_contains($vid, $q) && !str_contains($id, $q)) {
            return false;
        }
    }
    return true;
}));

// Apply Ascending vs Descending display sort
if ($sortOrder === 'desc') {
    $displayLessons = array_reverse($displayLessons);
}

// Pagination for e-PATA lessons (40 per page to prevent lag)
$perPage = 40;
$totalLessonsCount = count($displayLessons);
$totalPages = max(1, (int)ceil($totalLessonsCount / $perPage));
$page = max(1, min($totalPages, (int)($_GET['p'] ?? 1)));
$offset = ($page - 1) * $perPage;
$paginatedLessons = array_slice($displayLessons, $offset, $perPage);

// Status message from redirects
if (isset($_GET['msg'])) {
    if ($_GET['msg'] === 'logged_out') {
        $alert = "You have been logged out safely.";
        $alertType = 'info';
    } elseif ($_GET['msg'] === 'session_expired') {
        $alert = "Session expired due to inactivity. Please log in again.";
        $alertType = 'danger';
    } elseif ($_GET['msg'] === 'schedule_saved' && !empty($_SESSION['logged_in'])) {
        $alert = 'Live class schedule updated.';
        $alertType = 'success';
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>e-Jataka Admin Portal • Broadcast & e-PATA Manager</title>
  <meta name="robots" content="noindex, nofollow, noarchive">
  <style>
    :root {
      --bg: #0f172a;
      --card-bg: #1e293b;
      --card-border: #334155;
      --text: #f8fafc;
      --text-muted: #94a3b8;
      --accent: #2563eb;
      --accent-hover: #1d4ed8;
      --gold: #f59e0b;
      --gold-hover: #d97706;
      --danger: #ef4444;
      --success: #10b981;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 24px 16px 80px 16px;
    }
    .admin-container {
      width: 100%;
      max-width: 960px;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .admin-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 20px;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 12px;
      flex-wrap: wrap;
      gap: 12px;
    }
    .admin-brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .admin-brand h1 { font-size: 1.25rem; font-weight: 800; }
    .admin-brand span { font-size: 12px; color: var(--gold); font-weight: 700; text-transform: uppercase; }

    /* Nav Tabs */
    .admin-tabs {
      display: flex;
      gap: 8px;
      background: var(--card-bg);
      padding: 6px;
      border-radius: 10px;
      border: 1px solid var(--card-border);
      overflow-x: auto;
    }
    .tab-btn {
      flex: 1;
      padding: 10px 18px;
      border-radius: 8px;
      text-decoration: none;
      font-size: 14px;
      font-weight: 700;
      color: var(--text-muted);
      text-align: center;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: all 0.2s;
      white-space: nowrap;
    }
    .tab-btn:hover { color: #fff; background: rgba(255,255,255,0.05); }
    .tab-btn.active {
      background: var(--gold);
      color: #0f172a;
    }

    .alert-banner {
      padding: 12px 18px;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
    }
    .alert-success { background: rgba(16, 185, 129, 0.15); border: 1px solid var(--success); color: #34d399; }
    .alert-danger { background: rgba(239, 68, 68, 0.15); border: 1px solid var(--danger); color: #f87171; }
    .alert-info { background: rgba(37, 99, 235, 0.15); border: 1px solid var(--accent); color: #60a5fa; }

    .card {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 12px;
      padding: 22px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.25);
    }
    .card-title {
      font-size: 1.15rem;
      font-weight: 700;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      color: var(--gold);
    }
    .form-group {
      margin-bottom: 15px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    label { font-size: 13px; font-weight: 600; color: var(--text-muted); }
    input, select, textarea {
      width: 100%;
      padding: 10px 12px;
      border-radius: 8px;
      border: 1px solid var(--card-border);
      background: #0b1120;
      color: var(--text);
      font-size: 14px;
      font-family: inherit;
      outline: none;
      transition: border-color 0.15s;
    }
    input:focus, select:focus, textarea:focus { border-color: var(--gold); }
    textarea { min-height: 100px; resize: vertical; line-height: 1.5; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    @media (max-width: 650px) { .row { grid-template-columns: 1fr; } }

    .btn {
      padding: 9px 16px;
      border-radius: 8px;
      border: none;
      font-size: 13.5px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      transition: all 0.15s;
      text-decoration: none;
    }
    .btn-gold { background: var(--gold); color: #0f172a; }
    .btn-gold:hover { background: var(--gold-hover); }
    .btn-primary { background: var(--accent); color: #fff; }
    .btn-primary:hover { background: var(--accent-hover); }
    .btn-danger { background: var(--danger); color: #fff; font-size: 12px; padding: 6px 12px; }
    .btn-danger:hover { background: #dc2626; }
    .btn-outline { background: transparent; border: 1px solid var(--card-border); color: var(--text-muted); font-size: 13px; padding: 7px 12px; }
    .btn-outline:hover { color: #fff; border-color: #fff; }

    /* Lesson Card / Table Styling */
    .lesson-item {
      padding: 14px;
      border: 1px solid var(--card-border);
      border-radius: 10px;
      background: #0b1120;
      margin-bottom: 12px;
      display: flex;
      gap: 14px;
      align-items: center;
    }
    @media (max-width: 600px) {
      .lesson-item { flex-direction: column; align-items: stretch; }
    }
    .lesson-thumb {
      width: 120px;
      aspect-ratio: 16/9;
      background: #1e293b;
      border-radius: 6px;
      overflow: hidden;
      flex-shrink: 0;
      position: relative;
    }
    .lesson-thumb img { width: 100%; height: 100%; object-fit: cover; }
    .lesson-info { flex: 1; min-width: 0; }
    .lesson-title-text { font-size: 14.5px; font-weight: 700; margin-bottom: 4px; line-height: 1.4; }
    .lesson-meta-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12px; color: var(--text-muted); }

    .badge {
      font-size: 11px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 4px;
      text-transform: uppercase;
    }
    .badge-on { background: rgba(16, 185, 129, 0.2); color: #34d399; }
    .badge-off { background: rgba(148, 163, 184, 0.2); color: #94a3b8; }
    .badge-playlist { background: rgba(245, 158, 11, 0.2); color: #fbbf24; }
    .badge-urgent { background: rgba(239, 68, 68, 0.2); color: #f87171; }
    .badge-important { background: rgba(245, 158, 11, 0.2); color: #fbbf24; }
    .badge-normal { background: rgba(59, 130, 246, 0.2); color: #60a5fa; }

    /* Pagination */
    .pagination-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      padding: 12px 0 0 0;
      border-top: 1px solid var(--card-border);
      font-size: 13px;
    }
  </style>
</head>
<body>
<div class="admin-container">

  <!-- Header -->
  <div class="admin-header">
    <div class="admin-brand">
      <span style="font-size: 28px;">🔮</span>
      <div>
        <h1>e-Jataka Sandesh Portal</h1>
        <span>Admin Console • Broadcast &amp; e-PATA Manager</span>
      </div>
    </div>
    <?php if (!empty($_SESSION['logged_in'])): ?>
      <a href="?action=logout" class="btn btn-outline">Logout ➔</a>
    <?php endif; ?>
  </div>

  <!-- Alert Messages -->
  <?php if ($alert): ?>
    <div class="alert-banner alert-<?= $alertType ?>">
      <?= sanitize($alert) ?>
    </div>
  <?php endif; ?>

  <?php if (empty($_SESSION['logged_in'])): ?>
    <!-- ------------------------------------------------------------- -->
    <!-- LOGIN SCREEN (SHA-256 Protected)                              -->
    <!-- ------------------------------------------------------------- -->
    <div class="card" style="max-width: 440px; margin: 40px auto 0;">
      <h2 class="card-title">🔒 Administrator Authentication</h2>
      <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 20px;">
        Protected with SHA-256 cryptographic verification and brute-force rate-limiting.
      </p>

      <form method="POST" action="">
        <div style="display:none; visibility:hidden;" aria-hidden="true">
          <input type="text" name="admin_bot_trap" value="" tabindex="-1" autocomplete="off">
        </div>

        <div class="form-group">
          <label for="password">Administrator Password</label>
          <input type="password" id="password" name="password" required autofocus placeholder="Enter Admin Password">
        </div>
        <button type="submit" name="login_submit" class="btn btn-gold" style="width: 100%; margin-top: 10px;">
          Unlock Portal ➔
        </button>
      </form>
    </div>

  <?php else: ?>
    <!-- ------------------------------------------------------------- -->
    <!-- NAVIGATION TABS: Notices vs e-PATA vs Backup & Restore          -->
    <!-- ------------------------------------------------------------- -->
    <nav class="admin-tabs" aria-label="Portal Navigation Tabs">
      <a href="?tab=notices" class="tab-btn <?= $activeTab === 'notices' ? 'active' : '' ?>">
        📢 Broadcast Notices (<?= count($currentNotices) ?>)
      </a>
      <a href="?tab=epata" class="tab-btn <?= $activeTab === 'epata' ? 'active' : '' ?>">
        🎓 e-PATA Lessons (<?= count($allLessons) ?>)
      </a>
      <a href="?tab=live-classes" class="tab-btn <?= $activeTab === 'live-classes' ? 'active' : '' ?>">
        Live Classes
      </a>
      <a href="?tab=backup" class="tab-btn <?= $activeTab === 'backup' ? 'active' : '' ?>">
        💾 Backup &amp; Restore
      </a>
    </nav>

    <?php if ($activeTab === 'notices'): ?>
      <!-- =========================================================== -->
      <!-- TAB 1: BROADCAST NOTICES MANAGER                            -->
      <!-- =========================================================== -->
      <div class="card">
        <h2 class="card-title">📢 Post New Announcement to Students</h2>
        <form method="POST" action="">
          <input type="hidden" name="csrf_token" value="<?= getCsrfToken() ?>">
          <input type="hidden" name="active_tab" value="notices">

          <div class="form-group">
            <label for="title">Notice Title *</label>
            <input type="text" id="title" name="title" required placeholder="e.g. Special Online Class on Gochara this Sunday">
          </div>

          <div class="row">
            <div class="form-group">
              <label for="priority">Priority Level</label>
              <select id="priority" name="priority">
                <option value="important">Important (Default)</option>
                <option value="urgent">Urgent</option>
                <option value="normal">Normal</option>
              </select>
            </div>

            <div class="form-group">
              <label for="date">Notice Date</label>
              <input type="date" id="date" name="date" value="<?= date('Y-m-d') ?>">
            </div>
          </div>

          <div class="row">
            <div class="form-group">
              <label for="end_date">Auto-Expiry End Date (Optional)</label>
              <input type="date" id="end_date" name="end_date" placeholder="YYYY-MM-DD">
              <small style="font-size: 11px; color: var(--text-muted);">After this date, the notice is automatically hidden.</small>
            </div>

            <div class="form-group">
              <label for="author">Author / Instructor Tag</label>
              <input type="text" id="author" name="author" value="Srikanth Dharmavaram (Vaiswanara)">
            </div>
          </div>

          <div class="row">
            <div class="form-group">
              <label for="link">Resource / Class Link (Optional)</label>
              <input type="url" id="link" name="link" placeholder="https://meet.google.com/xyz or YouTube link">
            </div>

            <div class="form-group">
              <label for="link_text">Link Button Label</label>
              <input type="text" id="link_text" name="link_text" placeholder="e.g. Join Google Meet Class">
            </div>
          </div>

          <div class="form-group">
            <label for="message">Announcement Message Body *</label>
            <textarea id="message" name="message" required placeholder="Write your announcement details here for your astrology students..."></textarea>
          </div>

          <button type="submit" name="create_notice" class="btn btn-primary" style="width: 100%; margin-top: 10px;">
            🚀 Publish Announcement (Broadcast Immediately)
          </button>
        </form>
      </div>

      <!-- Currently Broadcasted Notices List -->
      <div class="card">
        <h2 class="card-title">📋 Currently Broadcasted Notices (<?= count($currentNotices) ?>)</h2>
        <?php if (empty($currentNotices)): ?>
          <p style="font-size: 14px; color: var(--text-muted); text-align: center; padding: 20px 0;">
            No notices currently broadcasted. Post one above!
          </p>
        <?php else: ?>
          <?php foreach ($currentNotices as $n): ?>
            <?php 
              $p = $n['priority'] ?? 'normal';
              $badgeClass = $p === 'urgent' ? 'badge-urgent' : ($p === 'important' ? 'badge-important' : 'badge-normal');
            ?>
            <div class="lesson-item" style="display: flex; flex-direction: column; align-items: stretch;">
              <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span class="badge <?= $badgeClass ?>"><?= sanitize($p) ?></span>
                  <strong style="font-size: 15px;"><?= sanitize($n['title'] ?? '') ?></strong>
                </div>
                <div style="font-size: 12px; color: var(--text-muted);">
                  <span>Date: <?= sanitize($n['date'] ?? '') ?></span>
                  <?php if (!empty($n['endDate'])): ?>
                    <span> • Expires: <?= sanitize($n['endDate']) ?></span>
                  <?php endif; ?>
                </div>
              </div>

              <p style="font-size: 13.5px; line-height: 1.5; color: var(--text-muted); white-space: pre-wrap; margin: 8px 0;"><?= sanitize($n['message'] ?? '') ?></p>

              <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                <?php if (!empty($n['link'])): ?>
                  <a href="<?= sanitize($n['link']) ?>" target="_blank" rel="noopener noreferrer" style="color: #60a5fa; font-size: 12.5px; text-decoration: none;">
                    🔗 <?= sanitize($n['linkText'] ?? $n['link']) ?>
                  </a>
                <?php else: ?>
                  <span></span>
                <?php endif; ?>

                <form method="POST" action="" onsubmit="return confirm('Delete this announcement? Students will no longer see it.');">
                  <input type="hidden" name="csrf_token" value="<?= getCsrfToken() ?>">
                  <input type="hidden" name="notice_id" value="<?= sanitize($n['id'] ?? '') ?>">
                  <button type="submit" name="delete_notice" class="btn btn-danger">
                    🗑️ Delete
                  </button>
                </form>
              </div>
            </div>
          <?php endforeach; ?>
        <?php endif; ?>
      </div>

    <?php elseif ($activeTab === 'live-classes'): ?>
      <?php
        try {
            $classes = array_column(readLiveClasses(), null, 'id');
        } catch (RuntimeException $error) {
            $classes = [];
            echo '<p>' . sanitize($error->getMessage()) . '</p>';
        }
        $classToEdit = $classes[(string)($_GET['class_id'] ?? '')] ?? null;
      ?>
      <div class="card">
        <h2 class="card-title"><?= $classToEdit ? 'Edit Live Class' : 'Schedule a Live Class' ?></h2>
        <p>Enter the start and end times in India Standard Time (IST). The joining link is visible to anyone who can access the class schedule.</p>
        <form method="POST" action="">
          <input type="hidden" name="csrf_token" value="<?= getCsrfToken() ?>">
          <input type="hidden" name="active_tab" value="live-classes">
          <input type="hidden" name="class_id" value="<?= sanitize($classToEdit['id'] ?? '') ?>">
          <div class="form-group">
            <label for="class-title">Class title</label>
            <input type="text" name="class_title" id="class-title" required value="<?= sanitize($classToEdit['title'] ?? '') ?>">
          </div>
          <div class="row">
            <div class="form-group">
              <label for="class-start">Starts (IST)</label>
              <input type="datetime-local" name="class_start" id="class-start" required value="<?= $classToEdit ? formatLiveClassTime($classToEdit['start']) : '' ?>">
            </div>
            <div class="form-group">
              <label for="class-end">Ends (IST)</label>
              <input type="datetime-local" name="class_end" id="class-end" required value="<?= $classToEdit ? formatLiveClassTime($classToEdit['end']) : '' ?>">
            </div>
          </div>
          <div class="form-group">
            <label for="meet-url">Google Meet URL</label>
            <input type="url" name="meet_url" id="meet-url" required value="<?= sanitize($classToEdit['meetUrl'] ?? '') ?>">
          </div>
          <button type="submit" name="save_live_class" class="btn btn-primary">Save Class</button>
          <?php if ($classToEdit): ?><a href="?tab=live-classes" class="btn">Cancel</a><?php endif; ?>
        </form>
      </div>
      <div class="card">
        <h2 class="card-title">Scheduled Classes</h2>
        <?php if (!$classes): ?><p>No classes have been scheduled.</p><?php endif; ?>
        <?php foreach ($classes as $item): ?>
          <p><strong><?= sanitize($item['title']) ?></strong> · <?= str_replace('T', ' ', formatLiveClassTime($item['start'])) ?> IST</p>
          <form method="POST" action="" onsubmit="return confirm('Remove this class from the schedule?')">
            <input type="hidden" name="csrf_token" value="<?= getCsrfToken() ?>">
            <input type="hidden" name="active_tab" value="live-classes">
            <input type="hidden" name="class_id" value="<?= sanitize($item['id']) ?>">
            <a href="?tab=live-classes&amp;class_id=<?= rawurlencode($item['id']) ?>" class="btn">Edit</a>
            <button type="submit" name="delete_live_class" class="btn btn-danger">Remove</button>
          </form>
        <?php endforeach; ?>
      </div>
    <?php elseif ($activeTab === 'epata'): ?>
      <!-- =========================================================== -->
      <!-- TAB 2: e-PATA LESSONS MANAGER                               -->
      <!-- =========================================================== -->

      <!-- Add / Edit Lesson Form -->
      <div class="card" id="lesson_form_box">
        <h2 class="card-title">
          <span><?= $editingLesson ? '✏️ Edit Lesson: ' . sanitize($editingLesson['title'] ?? '') : '➕ Add New Class to e-PATA' ?></span>
          <div style="display: flex; gap: 8px;">
            <?php if ($editingLesson): ?>
              <a href="?tab=epata" class="btn btn-outline" style="font-size: 12px; padding: 4px 10px;">Cancel Edit</a>
            <?php endif; ?>
            <a href="?tab=backup" class="btn btn-outline" style="font-size: 12px; padding: 4px 10px; border-color: var(--gold); color: var(--gold);" title="Open dedicated Backup, Excel Export & Import tab">
              💾 Backup Tab (Excel / CSV / Import) ➔
            </a>
          </div>
        </h2>

        <form method="POST" action="">
          <input type="hidden" name="csrf_token" value="<?= getCsrfToken() ?>">
          <input type="hidden" name="active_tab" value="epata">
          <?php if ($editingLesson): ?>
            <input type="hidden" name="is_edit" value="1">
            <input type="hidden" name="original_id" value="<?= sanitize($editingLesson['id'] ?? '') ?>">
          <?php endif; ?>

          <div class="row">
            <div class="form-group">
              <label for="playlist_choice">Select Course / Playlist *</label>
              <select id="playlist_choice" name="playlist_choice" onchange="toggleCustomPlaylist(this.value)">
                <?php foreach ($uniquePlaylists as $pl): ?>
                  <option value="<?= sanitize($pl) ?>" <?= ($editingLesson && ($editingLesson['playlist'] ?? '') === $pl) ? 'selected' : '' ?>>
                    <?= sanitize($pl) ?>
                  </option>
                <?php endforeach; ?>
                <option value="__NEW__" <?= ($editingLesson && !in_array($editingLesson['playlist'] ?? '', $uniquePlaylists, true)) ? 'selected' : '' ?>>
                  ➕ Create New Course / Playlist...
                </option>
              </select>
            </div>

            <div class="form-group" id="custom_playlist_group" style="display: <?= ($editingLesson && !in_array($editingLesson['playlist'] ?? '', $uniquePlaylists, true)) ? 'flex' : 'none' ?>;">
              <label for="custom_playlist">New Course / Playlist Name *</label>
              <input type="text" id="custom_playlist" name="custom_playlist" value="<?= sanitize($editingLesson['playlist'] ?? '') ?>" placeholder="e.g. JYOTISHA(English)-2026">
            </div>
          </div>

          <div class="form-group">
            <label for="lesson_title">Lesson Title *</label>
            <input type="text" id="lesson_title" name="lesson_title" required value="<?= sanitize($editingLesson['title'] ?? '') ?>" placeholder="e.g. KA15: Planetary Combinations for Wealth & Career">
          </div>

          <div class="row">
            <div class="form-group">
              <label for="video_input">YouTube Video URL or Video ID *</label>
              <input type="text" id="video_input" name="video_input" required value="<?= sanitize($editingLesson['videoUrl'] ?? $editingLesson['videoId'] ?? '') ?>" placeholder="https://www.youtube.com/watch?v=... or 11-char ID">
              <small style="font-size: 11px; color: var(--text-muted);">
                Accepts full YouTube link, short link, or 11-char ID. Formats automatically.
              </small>
            </div>

            <div class="form-group">
              <label for="pdf_link">Study Notes / PDF Link (Google Drive / Direct URL)</label>
              <input type="url" id="pdf_link" name="pdf_link" value="<?= sanitize($editingLesson['pdfLink'] ?? '') ?>" placeholder="https://drive.google.com/file/d/... or PDF URL">
            </div>
          </div>

          <div class="row">
            <div class="form-group">
              <label for="docx_url">DOCX Notes URL (e-PATA Book Reader)</label>
              <input type="url" id="docx_url" name="docx_url" value="<?= sanitize($editingLesson['docxUrl'] ?? '') ?>" placeholder="https://epata-notes.pages.dev/.../KA01.docx">
              <small style="font-size: 11px; color: var(--text-muted);">
                Direct link to .docx file for interactive reading in full-screen book reader.
              </small>
            </div>

            <div class="form-group">
              <label for="url">Specific Web Tool / Resource Link (URL)</label>
              <input type="url" id="url" name="url" value="<?= sanitize($editingLesson['url'] ?? '') ?>" placeholder="https://example.com/tool or astrology calculator link">
              <small style="font-size: 11px; color: var(--text-muted);">
                Displays a dedicated web link/globe icon on the lesson card.
              </small>
            </div>
          </div>

          <div class="row">
            <div class="form-group">
              <label for="status">Lesson Visibility Status</label>
              <select id="status" name="status">
                <option value="ON" <?= (!$editingLesson || ($editingLesson['status'] ?? '') === 'ON') ? 'selected' : '' ?>>
                  ON (Visible to Students)
                </option>
                <option value="OFF" <?= ($editingLesson && ($editingLesson['status'] ?? '') === 'OFF') ? 'selected' : '' ?>>
                  OFF (Hidden / Draft)
                </option>
              </select>
            </div>

            <?php if (!$editingLesson): ?>
              <div class="form-group">
                <label for="position">Add Position in Course</label>
                <select id="position" name="position">
                  <option value="end">Add to End of Course (Default)</option>
                  <option value="start">Add to Beginning of Course</option>
                </select>
              </div>
            <?php endif; ?>
          </div>

          <button type="submit" name="save_lesson" class="btn btn-gold" style="width: 100%; margin-top: 10px;">
            <?= $editingLesson ? '💾 Save Changes to Lesson' : '➕ Save & Add Lesson to e-PATA' ?>
          </button>
        </form>
      </div>

      <!-- Filter & Search Bar -->
      <div class="card" style="padding: 16px 20px;">
        <form method="GET" action="" style="display: flex; gap: 12px; flex-wrap: wrap; align-items: center;">
          <input type="hidden" name="tab" value="epata">

          <div style="flex: 1; min-width: 220px;">
            <input type="text" name="q" value="<?= sanitize($searchQuery) ?>" placeholder="Search lessons by title, ID, or keyword...">
          </div>

          <div style="min-width: 200px;">
            <select name="filter_playlist" onchange="this.form.submit()">
              <option value="">-- All Courses (<?= count($allLessons) ?>) --</option>
              <?php foreach ($uniquePlaylists as $pl): ?>
                <?php 
                  $cnt = count(array_filter($allLessons, fn($l) => ($l['playlist'] ?? '') === $pl));
                ?>
                <option value="<?= sanitize($pl) ?>" <?= $filterPlaylist === $pl ? 'selected' : '' ?>>
                  <?= sanitize($pl) ?> (<?= $cnt ?>)
                </option>
              <?php endforeach; ?>
            </select>
          </div>

          <div style="min-width: 170px;">
            <select name="sort" onchange="this.form.submit()">
              <option value="asc" <?= $sortOrder === 'asc' ? 'selected' : '' ?>>⬆️ Order: Ascending</option>
              <option value="desc" <?= $sortOrder === 'desc' ? 'selected' : '' ?>>⬇️ Order: Descending</option>
            </select>
          </div>

          <button type="submit" class="btn btn-primary" style="padding: 10px 18px;">
            🔍 Filter
          </button>

          <?php if ($filterPlaylist !== '' || $searchQuery !== '' || $sortOrder !== 'asc'): ?>
            <a href="?tab=epata" class="btn btn-outline">Reset</a>
          <?php endif; ?>
        </form>
      </div>

      <!-- Lessons Catalog List -->
      <div class="card">
        <h2 class="card-title">
          <span>📚 Catalog Lessons (<?= $totalLessonsCount ?> found)</span>
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-size: 12px; color: var(--gold); font-weight: 600;">
              <?= $sortOrder === 'desc' ? '⬇️ Descending View' : '⬆️ Ascending View' ?>
            </span>
            <span style="font-size: 12.5px; color: var(--text-muted); font-weight: normal;">
              Page <?= $page ?> of <?= $totalPages ?>
            </span>
          </div>
        </h2>

        <?php if (empty($paginatedLessons)): ?>
          <p style="font-size: 14px; color: var(--text-muted); text-align: center; padding: 30px 0;">
            No lessons match your current course or search filter.
          </p>
        <?php else: ?>
          <?php foreach ($paginatedLessons as $lesson): ?>
            <?php 
              $isOff = ($lesson['status'] ?? 'ON') === 'OFF';
              $vid = $lesson['videoId'] ?? '';
              $thumb = $lesson['thumbnail'] ?? ($vid ? "https://img.youtube.com/vi/{$vid}/mqdefault.jpg" : "");
            ?>
            <div class="lesson-item">
              <!-- Thumbnail -->
              <div class="lesson-thumb">
                <?php if ($thumb): ?>
                  <img src="<?= sanitize($thumb) ?>" alt="Lesson Thumbnail" loading="lazy">
                <?php endif; ?>
              </div>

              <!-- Lesson Details -->
              <div class="lesson-info">
                <div class="lesson-title-text"><?= sanitize($lesson['title'] ?? 'Untitled') ?></div>
                <div class="lesson-meta-row">
                  <span class="badge badge-playlist"><?= sanitize($lesson['playlist'] ?? 'Course') ?></span>
                  <span class="badge <?= $isOff ? 'badge-off' : 'badge-on' ?>"><?= $isOff ? 'OFF (Hidden)' : 'ON (Active)' ?></span>
                  
                  <?php if (!empty($lesson['videoId'])): ?>
                    <span>ID: <code><?= sanitize($lesson['videoId']) ?></code></span>
                    <a href="https://www.youtube.com/watch?v=<?= sanitize($lesson['videoId']) ?>" target="_blank" rel="noopener noreferrer" style="color: #60a5fa; text-decoration: none;">
                      📺 YouTube ↗
                    </a>
                  <?php endif; ?>

                  <?php if (!empty($lesson['pdfLink'])): ?>
                    <a href="<?= sanitize($lesson['pdfLink']) ?>" target="_blank" rel="noopener noreferrer" style="color: var(--gold); text-decoration: none;">
                      📄 PDF Notes ↗
                    </a>
                  <?php endif; ?>

                  <?php if (!empty($lesson['docxUrl'])): ?>
                    <a href="<?= sanitize($lesson['docxUrl']) ?>" target="_blank" rel="noopener noreferrer" style="color: #38bdf8; text-decoration: none;">
                      📘 DOCX ↗
                    </a>
                  <?php endif; ?>

                  <?php if (!empty($lesson['url'])): ?>
                    <a href="<?= sanitize($lesson['url']) ?>" target="_blank" rel="noopener noreferrer" style="color: #34d399; text-decoration: none;">
                      🌐 Web Tool ↗
                    </a>
                  <?php endif; ?>
                </div>
              </div>

              <!-- Action Buttons -->
              <div style="display: flex; gap: 5px; align-items: center; flex-wrap: wrap;">
                <!-- Reorder Up / Down Buttons -->
                <form method="POST" action="" style="display:inline-flex;">
                  <input type="hidden" name="csrf_token" value="<?= getCsrfToken() ?>">
                  <input type="hidden" name="active_tab" value="epata">
                  <input type="hidden" name="lesson_id" value="<?= sanitize($lesson['id'] ?? '') ?>">
                  <input type="hidden" name="direction" value="up">
                  <button type="submit" name="move_lesson" class="btn btn-outline" style="font-size: 12px; padding: 5px 8px;" title="Move Lesson UP ⬆️ in Course">
                    ⬆️
                  </button>
                </form>

                <form method="POST" action="" style="display:inline-flex;">
                  <input type="hidden" name="csrf_token" value="<?= getCsrfToken() ?>">
                  <input type="hidden" name="active_tab" value="epata">
                  <input type="hidden" name="lesson_id" value="<?= sanitize($lesson['id'] ?? '') ?>">
                  <input type="hidden" name="direction" value="down">
                  <button type="submit" name="move_lesson" class="btn btn-outline" style="font-size: 12px; padding: 5px 8px;" title="Move Lesson DOWN ⬇️ in Course">
                    ⬇️
                  </button>
                </form>

                <!-- Toggle Status Button -->
                <form method="POST" action="">
                  <input type="hidden" name="csrf_token" value="<?= getCsrfToken() ?>">
                  <input type="hidden" name="active_tab" value="epata">
                  <input type="hidden" name="lesson_id" value="<?= sanitize($lesson['id'] ?? '') ?>">
                  <button type="submit" name="toggle_status" class="btn btn-outline" style="font-size: 11px; padding: 5px 9px;" title="Toggle between Active (ON) and Hidden (OFF)">
                    <?= $isOff ? 'Turn ON' : 'Turn OFF' ?>
                  </button>
                </form>

                <!-- Edit Button -->
                <a href="?tab=epata&edit_id=<?= urlencode($lesson['id'] ?? '') ?>#lesson_form_box" class="btn btn-outline" style="font-size: 11px; padding: 5px 9px;">
                  ✏️ Edit
                </a>

                <!-- Delete Button -->
                <form method="POST" action="" onsubmit="return confirm('Delete this lesson: <?= addslashes(sanitize($lesson['title'] ?? '')) ?>?');">
                  <input type="hidden" name="csrf_token" value="<?= getCsrfToken() ?>">
                  <input type="hidden" name="active_tab" value="epata">
                  <input type="hidden" name="lesson_id" value="<?= sanitize($lesson['id'] ?? '') ?>">
                  <button type="submit" name="delete_lesson" class="btn btn-danger" style="padding: 5px 9px;">
                    🗑️
                  </button>
                </form>
              </div>
            </div>
          <?php endforeach; ?>

          <!-- Pagination Bar -->
          <?php if ($totalPages > 1): ?>
            <div class="pagination-bar">
              <div>
                Showing <?= $offset + 1 ?> to <?= min($totalLessonsCount, $offset + $perPage) ?> of <?= $totalLessonsCount ?> lessons
              </div>
              <div style="display: flex; gap: 6px;">
                <?php if ($page > 1): ?>
                  <a href="?tab=epata&filter_playlist=<?= urlencode($filterPlaylist) ?>&q=<?= urlencode($searchQuery) ?>&sort=<?= urlencode($sortOrder) ?>&p=<?= $page - 1 ?>" class="btn btn-outline" style="font-size: 12px; padding: 4px 10px;">
                    ◀ Previous
                  </a>
                <?php endif; ?>
                <?php if ($page < $totalPages): ?>
                  <a href="?tab=epata&filter_playlist=<?= urlencode($filterPlaylist) ?>&q=<?= urlencode($searchQuery) ?>&sort=<?= urlencode($sortOrder) ?>&p=<?= $page + 1 ?>" class="btn btn-outline" style="font-size: 12px; padding: 4px 10px;">
                    Next ▶
                  </a>
                <?php endif; ?>
              </div>
            </div>
          <?php endif; ?>
        <?php endif; ?>
      </div>

    <?php elseif ($activeTab === 'backup'): ?>
      <!-- =========================================================== -->
      <!-- TAB 3: BACKUP & DATA CENTER (EXPORT & IMPORT)               -->
      <!-- =========================================================== -->

      <!-- Card 1: e-PATA Video Lessons Backup & Import -->
      <div class="card" style="border: 1px solid rgba(245, 158, 11, 0.45); background: linear-gradient(180deg, #1e293b 0%, #111a29 100%);">
        <h2 class="card-title">
          <span>🎓 e-PATA Video Lessons Backup &amp; Import (<?= count($allLessons) ?> Classes)</span>
          <span style="font-size: 12px; color: var(--gold); font-weight: normal;">
            Supports Kannada (ಕನ್ನಡ) &amp; Telugu (తెలుగు) scripts
          </span>
        </h2>

        <div class="row" style="gap: 18px; margin-top: 10px;">
          <!-- Export Subcard -->
          <div style="background: rgba(11, 17, 32, 0.7); padding: 18px; border-radius: 10px; border: 1px solid var(--card-border); display: flex; flex-direction: column; justify-content: space-between;">
            <div>
              <h4 style="font-size: 15px; color: #fff; margin-bottom: 8px; display: flex; align-items: center; gap: 8px;">
                <span>📤</span> Export Lessons
              </h4>
              <p style="font-size: 12.5px; color: var(--text-muted); line-height: 1.5; margin-bottom: 18px;">
                Download your complete lessons catalog. Excel (.xls) and CSV (.csv with UTF-8 BOM) render Kannada and Telugu scripts flawlessly without any distorted or question mark characters.
              </p>
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <a href="?action=export_lessons_excel" class="btn btn-gold" style="font-size: 13px; padding: 9px 15px;" title="Formatted table ready to open in Microsoft Excel">
                📊 Export Excel (.xls)
              </a>
              <a href="?action=export_lessons_csv" class="btn btn-outline" style="font-size: 13px; padding: 9px 15px; border-color: #38bdf8; color: #38bdf8;" title="CSV format with UTF-8 BOM for Excel & Google Sheets">
                📄 Export CSV (.csv)
              </a>
              <a href="?action=download_lessons" class="btn btn-outline" style="font-size: 13px; padding: 9px 15px;" title="Raw JSON lessons backup">
                📦 Download JSON
              </a>
            </div>
          </div>

          <!-- Import Subcard -->
          <div style="background: rgba(11, 17, 32, 0.7); padding: 18px; border-radius: 10px; border: 1px solid var(--card-border);">
            <h4 style="font-size: 15px; color: #fff; margin-bottom: 8px; display: flex; align-items: center; gap: 8px;">
              <span>📥</span> Import / Restore Lessons
            </h4>
            <p style="font-size: 12.5px; color: var(--text-muted); line-height: 1.5; margin-bottom: 14px;">
              Upload an Excel (.xls), CSV (.csv), or JSON (.json) file to update existing classes or add new classes in bulk.
            </p>

            <form method="POST" action="" enctype="multipart/form-data">
              <input type="hidden" name="csrf_token" value="<?= getCsrfToken() ?>">
              <input type="hidden" name="active_tab" value="backup">

              <div style="margin-bottom: 12px;">
                <label style="font-size: 12px; margin-bottom: 4px;">Choose File (.csv, .xls, .json) *</label>
                <input type="file" name="import_file" accept=".csv,.json,.xls,.xlsx,.txt" required style="font-size: 12px; padding: 8px; background: #0b1120;">
              </div>

              <div style="display: flex; gap: 18px; align-items: center; margin-bottom: 14px; font-size: 12.5px;">
                <label style="display: inline-flex; align-items: center; gap: 6px; cursor: pointer; color: var(--text);">
                  <input type="radio" name="import_mode" value="merge" checked style="width: auto; margin: 0;">
                  <span><strong>Merge</strong> (Update &amp; Append New)</span>
                </label>
                <label style="display: inline-flex; align-items: center; gap: 6px; cursor: pointer; color: var(--text);">
                  <input type="radio" name="import_mode" value="replace" style="width: auto; margin: 0;">
                  <span style="color: #f87171;"><strong>Replace</strong> (Overwrite Entire Catalog)</span>
                </label>
              </div>

              <button type="submit" name="import_lessons_submit" class="btn btn-primary" style="width: 100%; font-size: 13.5px;" onclick="return confirmImportMode(this.form)">
                🚀 Upload &amp; Import Lessons
              </button>
            </form>
          </div>
        </div>
      </div>

      <!-- Card 2: Broadcast Notices & Announcements Backup & Restore -->
      <div class="card" style="background: linear-gradient(180deg, #1e293b 0%, #111a29 100%);">
        <h2 class="card-title">
          <span>📢 Broadcast Notices &amp; Announcements (<?= count($currentNotices) ?> Active)</span>
          <span style="font-size: 12px; color: var(--text-muted); font-weight: normal;">broadcast.json Feed</span>
        </h2>

        <div class="row" style="gap: 18px; margin-top: 10px;">
          <!-- Export Notices -->
          <div style="background: rgba(11, 17, 32, 0.7); padding: 18px; border-radius: 10px; border: 1px solid var(--card-border); display: flex; flex-direction: column; justify-content: space-between;">
            <div>
              <h4 style="font-size: 15px; color: #fff; margin-bottom: 8px; display: flex; align-items: center; gap: 8px;">
                <span>📤</span> Export Notices Feed
              </h4>
              <p style="font-size: 12.5px; color: var(--text-muted); line-height: 1.5; margin-bottom: 18px;">
                Download your current broadcast announcements feed (JSON). You can keep this as a backup or upload to GitHub Gist / web server.
              </p>
            </div>
            <div>
              <a href="?action=download_notices" class="btn btn-outline" style="font-size: 13px; padding: 9px 15px; border-color: #f59e0b; color: #f59e0b;">
                📥 Download broadcast.json Backup
              </a>
            </div>
          </div>

          <!-- Restore Notices -->
          <div style="background: rgba(11, 17, 32, 0.7); padding: 18px; border-radius: 10px; border: 1px solid var(--card-border);">
            <h4 style="font-size: 15px; color: #fff; margin-bottom: 8px; display: flex; align-items: center; gap: 8px;">
              <span>📥</span> Restore Notices from JSON
            </h4>
            <p style="font-size: 12.5px; color: var(--text-muted); line-height: 1.5; margin-bottom: 14px;">
              Upload a previously saved <code>broadcast.json</code> file to restore announcements to students.
            </p>

            <form method="POST" action="" enctype="multipart/form-data">
              <input type="hidden" name="csrf_token" value="<?= getCsrfToken() ?>">
              <input type="hidden" name="active_tab" value="backup">

              <div style="margin-bottom: 12px;">
                <label style="font-size: 12px; margin-bottom: 4px;">Choose broadcast.json File *</label>
                <input type="file" name="notices_file" accept=".json" required style="font-size: 12px; padding: 8px; background: #0b1120;">
              </div>

              <button type="submit" name="import_notices_submit" class="btn btn-primary" style="width: 100%; font-size: 13.5px;" onclick="return confirm('Restore announcements from this file? (Current feed will be replaced; safety backup is created automatically).');">
                🔄 Restore Announcements
              </button>
            </form>
          </div>
        </div>
      </div>

      <!-- Card 3: Server config.json Runtime Feed Settings -->
      <div class="card" style="border: 1px solid rgba(59, 130, 246, 0.4); background: linear-gradient(180deg, #1e293b 0%, #111a29 100%);">
        <h2 class="card-title">
          <span>🌐 Server Live Feed Endpoints (config.json)</span>
          <span style="font-size: 12px; color: #60a5fa; font-weight: normal;">Public Feed URLs for Students</span>
        </h2>
        <p style="font-size: 13px; color: var(--text-muted); line-height: 1.5; margin-bottom: 16px;">
          These URLs determine where the student applications worldwide fetch <strong>broadcast notices</strong> and <strong>e-PATA recorded classes</strong>.
          You can point them to your central live domain (<code>https://vaiswanara.com/...</code>) or local relative files (<code>./lessons.json</code>, <code>./broadcast.json</code>).
        </p>

        <form method="POST" action="">
          <input type="hidden" name="csrf_token" value="<?= getCsrfToken() ?>">
          <input type="hidden" name="active_tab" value="backup">

          <div class="row">
            <div class="form-group">
              <label for="lessons_feed_url">e-PATA Video Lessons Feed URL</label>
              <input type="text" id="lessons_feed_url" name="lessons_feed_url" value="<?= sanitize($serverConfig['lessonsFeedUrl'] ?? '') ?>" placeholder="https://vaiswanara.com/jataka/lessons.json">
            </div>

            <div class="form-group">
              <label for="broadcast_feed_url">Broadcast Notices Feed URL</label>
              <input type="text" id="broadcast_feed_url" name="broadcast_feed_url" value="<?= sanitize($serverConfig['broadcastFeedUrl'] ?? '') ?>" placeholder="https://vaiswanara.com/jataka/broadcast.json">
            </div>
          </div>

          <div style="display: flex; gap: 10px; flex-wrap: wrap; margin-top: 10px; align-items: center;">
            <button type="submit" name="save_server_config" class="btn btn-primary" style="padding: 9px 18px;">
              💾 Save config.json
            </button>
            <button type="button" class="btn btn-outline" onclick="document.getElementById('lessons_feed_url').value = 'https://vaiswanara.com/jataka/lessons.json'; document.getElementById('broadcast_feed_url').value = 'https://vaiswanara.com/jataka/broadcast.json';">
              🌐 Set to vaiswanara.com
            </button>
            <button type="button" class="btn btn-outline" onclick="document.getElementById('lessons_feed_url').value = './lessons.json'; document.getElementById('broadcast_feed_url').value = './broadcast.json';">
              💻 Set to Local Files (./...)
            </button>
          </div>
        </form>
      </div>

    <?php endif; ?>

    <!-- Password Hash Helper Tool -->
    <div class="card" style="border-style: dashed; padding: 18px 22px;">
      <h3 style="font-size: 14px; color: var(--gold); margin-bottom: 8px;">🔑 Change Password Helper</h3>
      <p style="font-size: 12.5px; color: var(--text-muted); line-height: 1.5; margin-bottom: 12px;">
        To change your admin password in the future, enter your desired new password below, generate its SHA-256 hash, and update the <code>ADMIN_PASSWORD_HASH</code> line at the top of <code>sandesh.php</code>.
      </p>
      <div style="display: flex; gap: 10px; flex-wrap: wrap;">
        <input type="text" id="custom_pass" placeholder="Type new password..." style="flex: 1; min-width: 200px;">
        <button type="button" class="btn btn-outline" onclick="generateHash()">Generate SHA-256</button>
      </div>
      <div id="hash_result" style="margin-top: 10px; font-size: 12px; font-family: monospace; color: #34d399; word-break: break-all;"></div>
      <script>
        async function generateHash() {
          const val = document.getElementById('custom_pass').value;
          if (!val) return;
          const msgBuffer = new TextEncoder().encode(val);
          const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
          const hashArray = Array.from(new Uint8Array(hashBuffer));
          const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
          document.getElementById('hash_result').innerText = 'New SHA-256 Hash:\n' + hashHex;
        }

        function toggleCustomPlaylist(val) {
          const group = document.getElementById('custom_playlist_group');
          if (group) {
            group.style.display = (val === '__NEW__') ? 'flex' : 'none';
            if (val === '__NEW__') {
              document.getElementById('custom_playlist').focus();
            }
          }
        }

        function confirmImportMode(form) {
          const mode = form.querySelector('input[name="import_mode"]:checked').value;
          if (mode === 'replace') {
            return confirm("⚠️ WARNING: 'Replace' will overwrite all current lessons in the catalog with the uploaded file.\n\n(A safety backup of the current catalog will be automatically created before overwriting).\n\nAre you sure you want to proceed?");
          }
          return true;
        }
      </script>
    </div>

  <?php endif; ?>

</div>
</body>
</html>
