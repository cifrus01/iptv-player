#!/usr/bin/env python3
"""
Простой HTTP сервер для тестирования IPTV Web Player
Запуск: python3 server.py
"""

import http.server
import socketserver
import os
import sys
from pathlib import Path

# Порт для сервера
PORT = 8080

class CORSHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    """HTTP обработчик с поддержкой CORS"""
    
    def end_headers(self):
        # Добавляем CORS заголовки
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')
        super().end_headers()

    def do_OPTIONS(self):
        """Обрабатываем preflight запросы"""
        self.send_response(200)
        self.end_headers()

    def guess_type(self, path):
        """Определяем MIME типы для файлов"""
        mimetype, encoding = super().guess_type(path)
        
        # Специальные типы для наших файлов
        if path.endswith('.m3u') or path.endswith('.m3u8'):
            return 'application/vnd.apple.mpegurl'
        elif path.endswith('.ts'):
            return 'video/mp2t'
        elif path.endswith('.js'):
            return 'application/javascript'
        elif path.endswith('.css'):
            return 'text/css'
        
        return mimetype, encoding

def main():
    """Запускает HTTP сервер"""
    
    # Проверяем, что мы в правильной директории
    if not Path('index.html').exists():
        print("❌ Файл index.html не найден!")
        print("Убедитесь, что вы запускаете сервер из директории с проектом.")
        sys.exit(1)
    
    try:
        # Создаем сервер
        with socketserver.TCPServer(("", PORT), CORSHTTPRequestHandler) as httpd:
            print(f"🚀 IPTV Web Player сервер запущен!")
            print(f"📡 URL: http://localhost:{PORT}")
            print(f"📁 Директория: {os.getcwd()}")
            print("🔄 Для остановки нажмите Ctrl+C")
            print("-" * 50)
            
            # Запускаем сервер
            httpd.serve_forever()
            
    except KeyboardInterrupt:
        print("\n👋 Сервер остановлен")
    except OSError as e:
        if e.errno == 48:  # Address already in use
            print(f"❌ Порт {PORT} уже используется!")
            print("Попробуйте изменить PORT в начале файла или остановить другой сервер.")
        else:
            print(f"❌ Ошибка запуска сервера: {e}")
        sys.exit(1)
    except Exception as e:
        print(f"❌ Неожиданная ошибка: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()