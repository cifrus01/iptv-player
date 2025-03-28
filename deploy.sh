#!/bin/bash

# Остановка предыдущего процесса
pm2 stop iptv-player || true
pm2 delete iptv-player || true

# Очистка кэша и временных файлов
rm -rf .next
rm -rf node_modules/.cache

# Установка зависимостей
npm install

# Сборка проекта
npm run build

# Запуск приложения
pm2 start npm --name "iptv-player" -- start

# Сохранение конфигурации PM2
pm2 save

# Перезапуск PM2
pm2 restart all

echo "Деплой завершен успешно!" 