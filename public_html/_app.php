<?php
// Uygulama dosyaları web kökü dışındaki ~/wbn_app içindedir (güvenlik için public_html içine taşımayın).
// - Docker / üst dizin yerleşimi (/var/www/public_html): ../wbn_app
// - cPanel addon domain (~/public_html/wbuzznetwork.com): ../../wbn_app
define('PUBLIC_DIR', __DIR__);
$appBootstrap = is_file(__DIR__ . '/../wbn_app/bootstrap.php')
    ? __DIR__ . '/../wbn_app/bootstrap.php'
    : __DIR__ . '/../../wbn_app/bootstrap.php';
require $appBootstrap;
