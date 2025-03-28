# Инструкция по развертыванию IPTV Player

## Требования к серверу

- Ubuntu 22.04 LTS или новее
- Node.js 18+
- Nginx
- PM2
- SSL сертификат (Let's Encrypt)

## Установка зависимостей

```bash
# Обновление системы
sudo apt update && sudo apt upgrade -y

# Установка Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Установка Nginx
sudo apt install -y nginx

# Установка PM2
sudo npm install -g pm2

# Установка Certbot
sudo apt install -y certbot python3-certbot-nginx
```

## Настройка домена и SSL

```bash
# Получение SSL сертификата
sudo certbot --nginx -d iptv-player.xyz
```

## Развертывание приложения

1. Клонирование репозитория:
```bash
git clone [URL репозитория]
cd iptv-player
```

2. Установка зависимостей:
```bash
npm install
```

3. Копирование конфигурационных файлов:
```bash
# Копирование конфигурации Nginx
sudo cp nginx.conf /etc/nginx/sites-available/iptv-player.xyz
sudo ln -s /etc/nginx/sites-available/iptv-player.xyz /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default

# Проверка конфигурации Nginx
sudo nginx -t

# Перезапуск Nginx
sudo systemctl restart nginx
```

4. Настройка переменных окружения:
```bash
cp .env.example .env.production
# Отредактируйте .env.production, указав необходимые значения
```

5. Сборка и запуск приложения:
```bash
# Сделайте скрипт деплоя исполняемым
chmod +x deploy.sh

# Запуск деплоя
./deploy.sh
```

## Мониторинг

```bash
# Просмотр логов приложения
pm2 logs iptv-player

# Просмотр статуса приложения
pm2 status

# Мониторинг ресурсов
pm2 monit
```

## Обновление приложения

```bash
# Получение последних изменений
git pull

# Перезапуск деплоя
./deploy.sh
```

## Устранение неполадок

1. Проверка логов:
```bash
# Логи приложения
pm2 logs iptv-player

# Логи Nginx
sudo tail -f /var/log/nginx/error.log
sudo tail -f /var/log/nginx/access.log
```

2. Проверка статуса сервисов:
```bash
# Статус Nginx
sudo systemctl status nginx

# Статус приложения
pm2 status
```

3. Проверка портов:
```bash
sudo netstat -tulpn | grep LISTEN
```

## Безопасность

1. Настройка файрвола:
```bash
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable
```

2. Регулярное обновление:
```bash
sudo apt update && sudo apt upgrade -y
```

3. Мониторинг безопасности:
```bash
# Установка fail2ban
sudo apt install -y fail2ban
sudo systemctl enable fail2ban
sudo systemctl start fail2ban
``` 