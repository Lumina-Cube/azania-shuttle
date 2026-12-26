# azania-shuttle

## Enquiry form

The form posts to `send.php`, which emails the request. It needs PHP, so it does not send from Live Server.

1. In cPanel, under Email Accounts, create `website@azaniashuttlebrokers.co.za`.
2. Copy `mail/config.example.php` to `mail/config.php` and add the mailbox password. This file is not in git, so upload it by hand.
3. While testing, `to` can be your own address. Before launch, set it to `info@azaniashuttlebrokers.co.za`.

To try it on your computer: `docker run --rm -p 8080:8080 -v "$PWD":/app php:8.2-cli php -S 0.0.0.0:8080 -t /app`, then open http://localhost:8080.

Place names in `assets/places.txt` come from [GeoNames](https://www.geonames.org) (CC BY 4.0). Map data comes from Natural Earth (public domain).
