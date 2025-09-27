# 🚀 Развертывание IPTV Web Player

## Локальное тестирование

### Вариант 1: Python HTTP сервер (Рекомендуется)
```bash
# Linux/Mac
./start.sh

# Windows
start.bat

# Или напрямую
python3 server.py
```

Затем откройте: http://localhost:8080

### Вариант 2: Прямое открытие файла
Откройте `index.html` в браузере (может не работать из-за CORS)

## Веб-хостинг

### GitHub Pages
1. Создайте репозиторий на GitHub
2. Загрузите все файлы (кроме server.py, start.sh, start.bat)
3. В настройках репозитория включите GitHub Pages
4. Выберите ветку main как источник

### Netlify
1. Перетащите папку проекта на https://netlify.com/drop
2. Или подключите GitHub репозиторий

### Vercel
1. Установите Vercel CLI: `npm i -g vercel`
2. В папке проекта выполните: `vercel`
3. Следуйте инструкциям

### Обычный веб-хостинг
1. Загрузите все файлы (кроме Python скриптов) на хостинг
2. Убедитесь, что index.html доступен в корне

## Настройка CORS

Если возникают проблемы с CORS при загрузке плейлистов:

### Nginx
```nginx
location / {
    add_header Access-Control-Allow-Origin *;
    add_header Access-Control-Allow-Methods "GET, POST, OPTIONS";
    add_header Access-Control-Allow-Headers *;
}
```

### Apache (.htaccess)
```apache
Header add Access-Control-Allow-Origin "*"
Header add Access-Control-Allow-Methods "GET,POST,OPTIONS"
Header add Access-Control-Allow-Headers "*"
```

## Оптимизация для продакшена

1. **Минификация CSS/JS**: Используйте инструменты вроде UglifyJS
2. **Сжатие**: Включите gzip на сервере
3. **CDN**: Используйте CDN для Video.js и HLS.js
4. **Service Worker**: Добавьте для офлайн работы

## Безопасность

1. **HTTPS**: Обязательно используйте HTTPS в продакшене
2. **CSP**: Настройте Content Security Policy
3. **Валидация**: Проверяйте URL перед загрузкой

## Мониторинг

Добавьте аналитику для отслеживания:
- Ошибок воспроизведения
- Популярных каналов
- Производительности

## Поддержка браузеров

Тестировано на:
- ✅ Chrome 70+
- ✅ Firefox 65+
- ✅ Safari 12+
- ✅ Edge 79+
- ❌ Internet Explorer (не поддерживается)

## Устранение неполадок

### Плейлист не загружается
- Проверьте URL плейлиста
- Убедитесь в доступности CORS
- Попробуйте другой плейлист

### Видео не воспроизводится
- Проверьте поддержку HLS в браузере
- Убедитесь в стабильности интернета
- Попробуйте другой канал

### Медленная загрузка
- Проверьте скорость интернета
- Попробуйте другой сервер плейлиста
- Очистите кеш браузера