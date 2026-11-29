# Historial de comandos

## Fase 0: Repositorio y entorno

```powershell
# Clonar el repositorio desde GitHub
git clone https://github.com/TU-USUARIO/pagina-personal.git
cd pagina-personal

# Comprobar la carpeta raíz del repositorio
git rev-parse --show-toplevel

# Configurar mi identidad en Git (una sola vez por ordenador)
git config --global user.name "Tu Nombre"
git config --global user.email "tu-email@ejemplo.com"

# Comprobar en qué rama estoy
git branch
```

## Fase 1: Estructura base (en main)

```powershell
# Crear las carpetas del proyecto
New-Item -ItemType Directory -Force -Path ".github\workflows", "css", "data", "js", "scripts"

# Crear los archivos base
New-Item -ItemType File -Force -Path "index.html", "css\estilos.css", "js\main.js", "js\calendario.js", "historial.md", ".gitignore"

# Crear .gitkeep para que Git suba carpetas que de momento están vacías
New-Item -ItemType File -Force -Path ".github\workflows\.gitkeep", "scripts\.gitkeep"

# Crear noticias.json con contenido inicial, sin BOM
[System.IO.File]::WriteAllText("$PWD\data\noticias.json", "[]")

# Abrir el .gitignore en VS Code para pegar las reglas
code .gitignore

# Comprobar que el .gitignore ignora los exportados de prueba
[System.IO.File]::WriteAllText("$PWD\backup-prueba.json", "{}")
git status
Remove-Item backup-prueba.json

# Revisar el estado antes de subir
git status

# Primer commit y subida a main
git add .
git commit -m "Estructura base del proyecto"
git push
```

## Fase 2: HTML (rama feature/html)

```powershell
# Crear la rama desde main actualizado
git switch main
git pull
git switch -c feature/html

# Subir la rama con index.html y fusionarla en main
git add index.html
git commit -m "Añade estructura HTML de la página"
git push -u origin feature/html
git switch main
git pull
git merge feature/html
git push
git branch -d feature/html
```

## Fase 3: CSS (rama feature/css)

```powershell
git switch main
git pull
git switch -c feature/css

# Subir la rama con estilos.css y fusionarla en main
git add css\estilos.css
git commit -m "Añade estilos base, modo oscuro y diseño responsive"
git push -u origin feature/css
git switch main
git pull
git merge feature/css
git push
git branch -d feature/css
```

## Fase 4: JavaScript (rama feature/js)

```powershell
git switch main
git pull
git switch -c feature/js

# Subir la rama con main.js, calendario.js y noticias.json, y fusionarla
git add js\main.js js\calendario.js data\noticias.json
git commit -m "Añade lógica de noticias y calendario con localStorage"
git push -u origin feature/js
git switch main
git pull
git merge feature/js
git push
git branch -d feature/js
```

## Fase 5: Noticias automáticas (rama feature/noticias)

```powershell
git switch main
git pull
git switch -c feature/noticias

# Comprobar Python y probar el script en local
python --version
python scripts\actualizar_noticias.py

# Quitar los .gitkeep, porque las carpetas ya tienen archivos
git rm .github\workflows\.gitkeep scripts\.gitkeep

# Subir el script, el workflow y los datos, y fusionar en main
git add scripts\actualizar_noticias.py .github\workflows\actualizar-noticias.yml data\noticias.json
git commit -m "Añade script y workflow de actualización de noticias"
git push -u origin feature/noticias
git switch main
git pull
git merge feature/noticias
git push
git branch -d feature/noticias
```# pagina-personal