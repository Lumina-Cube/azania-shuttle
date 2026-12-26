<?php
/* Copy this file to config.php and fill it in. config.php is not in git, so upload it by hand. */
return [
    // Where enquiries arrive
    'to' => 'info@azaniashuttlebrokers.co.za',

    // The mailbox that sends them. Create it in cPanel, under Email Accounts.
    'from' => 'website@azaniashuttlebrokers.co.za',

    // That mailbox's password. Left empty, the server's own mail() is used instead.
    'password' => '',
    'host' => 'mail.azaniashuttlebrokers.co.za',
    'port' => 465,
];
