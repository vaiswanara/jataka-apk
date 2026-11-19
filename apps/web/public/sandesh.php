<?php
/**
 * e-Jataka 1.0 - Sandesh Portal (Secure Admin Broadcast Console)
 * 
 * 100% ISOLATED & INDEPENDENT:
 * - Does not touch or alter any React, TypeScript, or static build logic.
 * - Cloud Pages (Cloudflare, GitHub Pages) remain 100% pure static HTML/JS.
 * - This PHP file resides on your cPanel server solely to manage `broadcast.json`.
 * 
 * SECURITY SPECIFICATIONS:
 * - SHA-256 password hash comparison with constant-time hash_equals()
 * - Brute-Force Rate Limiting (locks out after 5 consecutive failed attempts)
 * - Anti-CSRF Token verification on every POST request
 * - Secure Cookie flags (HttpOnly, SameSite=Strict, Secure over HTTPS)
 * - Atomic file write with LOCK_EX for zero data corruption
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

// -----------------------------------------------------------------------------
// CONFIGURATION & CREDENTIALS
// -----------------------------------------------------------------------------
// SHA-256 Hash of your admin password:
define('ADMIN_PASSWORD_HASH', 'b8ffa75cdfcd1e2a919e55e190e4ae56968c0154e45e547a8a3ee744d3d68638');

// Target broadcast file in the same directory
define('BROADCAST_FILE', __DIR__ . '/broadcast.json');

// Session idle timeout: 30 minutes
define('SESSION_TIMEOUT', 1800);

// Rate limiting settings
define('MAX_LOGIN_ATTEMPTS', 5);
define('LOCKOUT_TIME', 900); // 15 minutes lockout

// -----------------------------------------------------------------------------
// SECURITY HELPERS (IP Rate Limiter, Anti-CSRF, Sanitizer)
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
    // 1. Session check
    if (!empty($_SESSION['lockout_until']) && time() < $_SESSION['lockout_until']) {
        return true;
    }
    // 2. IP file check (blocks bots that discard session cookies)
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
    // 1. Session record
    $_SESSION['failed_attempts'] = ($_SESSION['failed_attempts'] ?? 0) + 1;
    if ($_SESSION['failed_attempts'] >= MAX_LOGIN_ATTEMPTS) {
        $_SESSION['lockout_until'] = time() + LOCKOUT_TIME;
    }

    // 2. IP file record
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

    // 3. Sleep 1 second to throttle bot brute-force attacks and prevent CPU strain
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

$alert = null;
$alertType = 'info';

// -----------------------------------------------------------------------------
// ACTION HANDLERS
// -----------------------------------------------------------------------------

// 1. Logout
if (isset($_GET['action']) && $_GET['action'] === 'logout') {
    session_unset();
    session_destroy();
    header('Location: ' . $_SERVER['PHP_SELF'] . '?msg=logged_out');
    exit;
}

// 2. Login
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['login_submit'])) {
    // Automated bot honeypot trap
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
            header('Location: ' . $_SERVER['PHP_SELF']);
            exit;
        } else {
            recordFailedLogin();
            $attemptsLeft = MAX_LOGIN_ATTEMPTS - ($_SESSION['failed_attempts'] ?? 0);
            $alert = "Invalid administrator password. Attempts remaining: {$attemptsLeft}";
            $alertType = 'danger';
        }
    }
}

// 3. Post New Notice
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['create_notice'])) {
    if (empty($_SESSION['logged_in'])) {
        die('Unauthorized');
    }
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
        } elseif (mb_strlen($title) > 200) {
            $alert = "Notice title cannot exceed 200 characters.";
            $alertType = 'danger';
        } elseif (mb_strlen($message) > 5000) {
            $alert = "Notice message content cannot exceed 5,000 characters.";
            $alertType = 'danger';
        } else {
            // Read existing notices
            $notices = [];
            if (file_exists(BROADCAST_FILE)) {
                $raw = file_get_contents(BROADCAST_FILE);
                $decoded = json_decode($raw, true);
                if (is_array($decoded)) {
                    $notices = $decoded;
                }
            }

            // Generate clean unique ID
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

            // Prepend new notice at top
            array_unshift($notices, $newNotice);

            // Keep only latest 50 announcements to prevent file bloat
            if (count($notices) > 50) {
                $notices = array_slice($notices, 0, 50);
            }

            // Atomic write with exclusive file lock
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

// 4. Delete Notice
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['delete_notice'])) {
    if (empty($_SESSION['logged_in'])) {
        die('Unauthorized');
    }
    if (!verifyCsrfToken($_POST['csrf_token'] ?? null)) {
        $alert = "Security token validation failed (CSRF).";
        $alertType = 'danger';
    } else {
        $deleteId = $_POST['notice_id'] ?? '';
        if (file_exists(BROADCAST_FILE)) {
            $raw = file_get_contents(BROADCAST_FILE);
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

// Read current notices for display
$currentNotices = [];
if (!empty($_SESSION['logged_in']) && file_exists(BROADCAST_FILE)) {
    $raw = file_get_contents(BROADCAST_FILE);
    $decoded = json_decode($raw, true);
    if (is_array($decoded)) {
        $currentNotices = $decoded;
    }
}

// Status message from redirects
if (isset($_GET['msg'])) {
    if ($_GET['msg'] === 'logged_out') {
        $alert = "You have been logged out safely.";
        $alertType = 'info';
    } elseif ($_GET['msg'] === 'session_expired') {
        $alert = "Session expired due to inactivity. Please log in again.";
        $alertType = 'danger';
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>e-Jataka Admin • Post Broadcast Notice</title>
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
      padding: 30px 16px;
    }
    .admin-container {
      width: 100%;
      max-width: 720px;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .admin-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 20px;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 12px;
    }
    .admin-brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .admin-brand h1 { font-size: 1.25rem; font-weight: 800; }
    .admin-brand span { font-size: 12px; color: var(--gold); font-weight: 700; text-transform: uppercase; }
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
      padding: 24px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.25);
    }
    .card-title {
      font-size: 1.15rem;
      font-weight: 700;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--gold);
    }
    .form-group {
      margin-bottom: 16px;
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
    input:focus, select:focus, textarea:focus { border-color: var(--accent); }
    textarea { min-height: 110px; resize: vertical; line-height: 1.5; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    @media (max-width: 600px) { .row { grid-template-columns: 1fr; } }
    
    .btn {
      padding: 11px 20px;
      border-radius: 8px;
      border: none;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      transition: all 0.15s;
      text-decoration: none;
    }
    .btn-primary { background: var(--accent); color: #fff; width: 100%; }
    .btn-primary:hover { background: var(--accent-hover); }
    .btn-danger { background: var(--danger); color: #fff; font-size: 12px; padding: 6px 12px; }
    .btn-danger:hover { background: #dc2626; }
    .btn-outline { background: transparent; border: 1px solid var(--card-border); color: var(--text-muted); font-size: 13px; padding: 6px 12px; }
    .btn-outline:hover { color: #fff; border-color: #fff; }

    .notice-item {
      padding: 14px 16px;
      border: 1px solid var(--card-border);
      border-radius: 8px;
      background: #0b1120;
      margin-bottom: 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .notice-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }
    .badge {
      font-size: 11px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 4px;
      text-transform: uppercase;
    }
    .badge-urgent { background: rgba(239, 68, 68, 0.2); color: #f87171; }
    .badge-important { background: rgba(245, 158, 11, 0.2); color: #fbbf24; }
    .badge-normal { background: rgba(59, 130, 246, 0.2); color: #60a5fa; }
    .notice-meta { font-size: 12px; color: var(--text-muted); }
  </style>
</head>
<body>
<div class="admin-container">

  <!-- Header -->
  <div class="admin-header">
    <div class="admin-brand">
      <span style="font-size: 24px;">🔮</span>
      <div>
        <h1>e-Jataka Sandesh Portal</h1>
        <span>Admin Broadcast Console</span>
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
        <!-- Anti-Bot Honeypot: Hidden from real humans, traps automated spam bots -->
        <div style="display:none; visibility:hidden;" aria-hidden="true">
          <input type="text" name="admin_bot_trap" value="" tabindex="-1" autocomplete="off">
        </div>

        <div class="form-group">
          <label for="password">Administrator Password</label>
          <input type="password" id="password" name="password" required autofocus placeholder="Enter Admin Password">
        </div>
        <button type="submit" name="login_submit" class="btn btn-primary" style="margin-top: 10px;">
          Unlock Portal ➔
        </button>
      </form>
    </div>

  <?php else: ?>
    <!-- ------------------------------------------------------------- -->
    <!-- LOGGED IN ADMIN DASHBOARD                                     -->
    <!-- ------------------------------------------------------------- -->

    <!-- Form: Post Announcement -->
    <div class="card">
      <h2 class="card-title">📢 Broadcast New Announcement to Students</h2>
      <form method="POST" action="">
        <input type="hidden" name="csrf_token" value="<?= getCsrfToken() ?>">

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

        <button type="submit" name="create_notice" class="btn btn-primary" style="margin-top: 10px;">
          🚀 Publish Announcement (Broadcast Immediately)
        </button>
      </form>
    </div>

    <!-- Active Broadcasts List -->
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
          <div class="notice-item">
            <div class="notice-header">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span class="badge <?= $badgeClass ?>"><?= sanitize($p) ?></span>
                <strong style="font-size: 15px;"><?= sanitize($n['title'] ?? '') ?></strong>
              </div>
              <div class="notice-meta">
                <span>Date: <?= sanitize($n['date'] ?? '') ?></span>
                <?php if (!empty($n['endDate'])): ?>
                  <span> • Expires: <?= sanitize($n['endDate']) ?></span>
                <?php endif; ?>
              </div>
            </div>

            <p style="font-size: 13.5px; line-height: 1.5; color: var(--text-muted); white-space: pre-wrap;"><?= sanitize($n['message'] ?? '') ?></p>

            <?php if (!empty($n['link'])): ?>
              <div style="font-size: 12px;">
                <a href="<?= sanitize($n['link']) ?>" target="_blank" rel="noopener noreferrer" style="color: #60a5fa; text-decoration: none;">
                  🔗 <?= sanitize($n['linkText'] ?? $n['link']) ?>
                </a>
              </div>
            <?php endif; ?>

            <div style="display: flex; justify-content: flex-end; margin-top: 4px;">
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

    <!-- Password Hash Helper Tool (Only visible to authenticated admin) -->
    <div class="card" style="border-style: dashed;">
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
      </script>
    </div>

  <?php endif; ?>

</div>
</body>
</html>

