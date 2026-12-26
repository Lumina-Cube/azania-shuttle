<?php
/* Receives the enquiry form and emails it. Settings are in mail/config.php. */

use PHPMailer\PHPMailer\PHPMailer;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
ini_set('display_errors', '0');

function done($code, $error = '')
{
    http_response_code($code);
    exit(json_encode($error === '' ? ['ok' => true] : ['ok' => false, 'error' => $error]));
}

/* One line of clean text, or several when $lines is true */
function field($name, $max, $lines = false)
{
    $value = $_POST[$name] ?? '';
    if (!is_string($value) || !preg_match('//u', $value)) {
        done(422, $name);
    }
    $value = str_replace("\r\n", "\n", $value);
    $value = trim(preg_replace($lines ? '/[^\P{C}\n]+/u' : '/\p{C}+/u', ' ', $value));
    if (preg_match_all('/./us', $value) > $max) {
        done(422, $name);
    }
    return $value;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    done(405, 'method');
}

/* Only this website may use the form */
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && preg_replace('#^https?://#', '', $origin) !== ($_SERVER['HTTP_HOST'] ?? '')) {
    done(403, 'origin');
}

/* People never see this field. Programs that fill in every field do. */
if (field('reference', 200) !== '') {
    done(200);
}

$name = field('name', 80);
$service = field('service', 80);
$email = field('email', 120);
$phone = field('phone', 30);
$from = field('from', 80);
$to = field('to', 80);
$date = field('date', 10);
$passengers = field('passengers', 4);
$notes = field('notes', 600, true);

foreach (['name' => $name, 'service' => $service, 'from' => $from, 'to' => $to] as $key => $value) {
    if ($value === '') {
        done(422, $key);
    }
}
if ($email === '' && $phone === '') {
    done(422, 'email');
}
if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    done(422, 'email');
}
if ($phone !== '' && !preg_match('/^\+?[\d\s()-]{9,30}$/', $phone)) {
    done(422, 'phone');
}
$day = DateTime::createFromFormat('!Y-m-d', $date);
if (!$day || $day->format('Y-m-d') !== $date) {
    done(422, 'date');
}
if (!preg_match('/^[1-9]\d{0,3}$/', $passengers)) {
    done(422, 'passengers');
}

$config = is_file(__DIR__ . '/mail/config.php') ? require __DIR__ . '/mail/config.php' : null;
if (!is_array($config) || empty($config['to']) || empty($config['from'])) {
    error_log('Enquiry form: mail/config.php is missing or incomplete');
    done(500, 'setup');
}

/* At most six enquiries in ten minutes from one address */
$log = sys_get_temp_dir() . '/azania-' . hash('sha256', __DIR__ . ($_SERVER['REMOTE_ADDR'] ?? ''));
$recent = array_filter(explode("\n", (string) @file_get_contents($log)), function ($t) {
    return (int) $t > time() - 600;
});
if (count($recent) >= 6) {
    done(429, 'limit');
}
@file_put_contents($log, implode("\n", array_merge($recent, [time()])), LOCK_EX);

$rows = [
    'Name' => $name,
    'Email' => $email,
    'Phone' => $phone,
    'Service' => $service,
    'From' => $from,
    'To' => $to,
    'Date' => $day->format('l, j F Y'),
    'Passengers' => $passengers,
    'Notes' => $notes,
];
$body = "New transport enquiry from the website\n\n";
foreach ($rows as $label => $value) {
    if ($value !== '') {
        $body .= "$label: $value\n";
    }
}
if ($email !== '') {
    $body .= "\nReply to this email to answer $name directly.\n";
}

require __DIR__ . '/mail/phpmailer/Exception.php';
require __DIR__ . '/mail/phpmailer/PHPMailer.php';
require __DIR__ . '/mail/phpmailer/SMTP.php';

try {
    $mail = new PHPMailer(true);
    $mail->CharSet = PHPMailer::CHARSET_UTF8;
    if (!empty($config['password'])) {
        $mail->isSMTP();
        $mail->Host = $config['host'];
        $mail->Port = (int) $config['port'];
        $mail->SMTPSecure = $config['secure'] ?? PHPMailer::ENCRYPTION_SMTPS;
        $mail->SMTPAuth = true;
        $mail->Username = $config['from'];
        $mail->Password = $config['password'];
        $mail->Timeout = 15;
    }
    $mail->setFrom($config['from'], 'Azania website');
    $mail->Sender = $config['from'];
    $mail->addAddress($config['to']);
    if ($email !== '') {
        $mail->addReplyTo($email, $name);
    }
    $mail->Subject = "Transport enquiry: $from to $to";
    $mail->Body = $body;
    $mail->send();
} catch (Throwable $e) {
    error_log('Enquiry form: ' . $e->getMessage());
    done(502, 'send');
}

done(200);
