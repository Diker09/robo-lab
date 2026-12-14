# Cómo continuar sin perder el trabajo

## Dónde está hoy
- Código y documentos: carpeta compartida del proyecto en Claude Duet, `/mnt/project-files/robo-lab/`
  (sin `node_modules` ni `dist`). Cualquier conversación nueva del proyecto la puede leer.
- Prototipo publicado como página privada en claude.ai.

## Paso que lo hace durable: un repositorio en GitHub
1. Crear un repositorio **privado** `robo-lab` en la cuenta de GitHub ya conectada (lo puede crear Claude con tu sí).
2. Subir este proyecto como primer commit.
3. A partir de ahí, cada fase se trabaja en una rama y se integra con un pull request que tú apruebas desde el celular
   (app de GitHub o navegador).
4. (0.2) Hacer público el repositorio y activar GitHub Pages (origen: GitHub Actions) para tener una URL propia,
   instalable como PWA en Android. El workflow `.github/workflows/deploy.yml` publica cada cambio en `main`.

## Continuar desde Claude Code
- **Desde el celular**: en Claude Duet basta pedir la siguiente fase; se trabaja en una sesión en la nube sobre el
  repositorio. También sirve Claude Code en claude.ai/code con el repositorio seleccionado.
- **Desde el computador**: `git clone`, `npm install`, `npm test`, `npm run dev`. El archivo `CLAUDE.md` le explica a
  Claude Code las reglas del proyecto.

## Comandos
```
npm install
npm test          # pruebas
npm run dev       # servidor local
npm run build     # build de producción en dist/
```
