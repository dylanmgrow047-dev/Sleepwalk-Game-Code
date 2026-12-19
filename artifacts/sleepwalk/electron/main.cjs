// ============================================================================
// SLEEPWALK — ELECTRON LAUNCHER (macOS Intel & Rosetta Moddable Edition)
// ----------------------------------------------------------------------------
// This file boots the Sleepwalk desktop window and serves your LIVE editable
// folders sitting right next to Sleepwalk.app:
//   - 01_GAME_CONFIG/*.js  -> live gameplay settings (entityLimit, speeds, etc.)
//   - 02_3D_MODELS/*.glb   -> live Blender 3D models (swap any .glb & relaunch)
// ============================================================================
const { app, BrowserWindow, Menu, shell } = require("electron");
const http = require("http");
const fs = require("fs");
const path = require("path");

const DIST_DIR = path.join(__dirname, "..", "dist");
const BUNDLED_MODELS_DIR = path.join(DIST_DIR, "models");

// Folder sitting directly alongside Sleepwalk.app (e.g. Sleepwalk-macOS-Moddable/)
function getBundleSiblingDir() {
  const exePath = app.getPath("exe");
  if (process.platform === "darwin" && exePath.includes(".app/Contents/MacOS")) {
    return path.resolve(exePath, "..", "..", "..", "..");
  }
  return path.dirname(exePath);
}

const SIBLING_DIR = getBundleSiblingDir();
const LIVE_CONFIG_DIR = path.join(SIBLING_DIR, "01_GAME_CONFIG");
const LIVE_MODELS_DIR = path.join(SIBLING_DIR, "02_ALL_GAME_ASSETS", "01_blender_glb_models");
const DESKTOP_MODELS_DIR = path.join(app.getPath("desktop"), "Sleepwalk", "models");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
};

// Reads every .js file in 01_GAME_CONFIG/ live on startup so edits take effect immediately!
function buildLiveModConfigScript() {
  let out = "window.__SLEEPWALK_MOD__ = window.__SLEEPWALK_MOD__ || {};\n";
  try {
    if (fs.existsSync(LIVE_CONFIG_DIR)) {
      const files = fs.readdirSync(LIVE_CONFIG_DIR).filter((f) => f.endsWith(".js")).sort();
      for (const file of files) {
        const full = path.join(LIVE_CONFIG_DIR, file);
        if (fs.statSync(full).isFile()) {
          out += `\n// --- Loaded live from 01_GAME_CONFIG/${file} ---\n`;
          out += fs.readFileSync(full, "utf8") + "\n";
        }
      }
    }
  } catch (err) {
    console.error("Failed to read 01_GAME_CONFIG:", err);
  }
  return out;
}

// Checks 02_3D_MODELS/ first, then Desktop/Sleepwalk/models/, then bundled defaults
function resolveExternalModel(urlPath) {
  if (!urlPath.startsWith("/models/")) return null;
  const rel = path.normalize(urlPath.slice("/models/".length)).replace(/^(\.\.(\/|\\|$))+/, "");
  for (const dir of [LIVE_MODELS_DIR, DESKTOP_MODELS_DIR]) {
    const candidate = path.join(dir, rel);
    if (candidate.startsWith(dir) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);

      // 1. Live-load 01_GAME_CONFIG/*.js whenever the game loads /mod-config.js
      if (urlPath === "/mod-config.js") {
        res.writeHead(200, {
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "no-store",
        });
        res.end(buildLiveModConfigScript());
        return;
      }

      // 2. Live-load custom Blender .glb models from 02_3D_MODELS/
      const externalModel = resolveExternalModel(urlPath);
      if (externalModel) {
        const ext = path.extname(externalModel).toLowerCase();
        res.writeHead(200, {
          "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
          "Cache-Control": "no-store",
        });
        fs.createReadStream(externalModel).pipe(res);
        return;
      }

      // 3. Serve bundled game files
      let filePath = path.join(DIST_DIR, urlPath === "/" ? "index.html" : urlPath);
      if (!filePath.startsWith(DIST_DIR)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, "index.html");
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

let serverRef = null;

async function createWindow() {
  const { server, port } = await startStaticServer();
  serverRef = server;
  Menu.setApplicationMenu(null);

  const win = new BrowserWindow({
    title: "Sleepwalk",
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: "#090c14",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // F11 = Fullscreen | Cmd+Shift+M = Open 02_3D_MODELS | Cmd+Shift+G = Open 01_GAME_CONFIG
  win.webContents.on("before-input-event", (event, input) => {
    if (input.type === "keyDown" && input.key === "F11") {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    } else if (input.type === "keyDown" && input.key.toLowerCase() === "m" && input.shift && (input.meta || input.control)) {
      shell.openPath(fs.existsSync(LIVE_MODELS_DIR) ? LIVE_MODELS_DIR : DESKTOP_MODELS_DIR);
      event.preventDefault();
    } else if (input.type === "keyDown" && input.key.toLowerCase() === "g" && input.shift && (input.meta || input.control)) {
      shell.openPath(LIVE_CONFIG_DIR);
      event.preventDefault();
    }
  });

  await win.loadURL(`http://127.0.0.1:${port}/`);
}

app.whenReady().then(createWindow);
app.on("window-all-closed", () => {
  if (serverRef) serverRef.close();
  app.quit();
});
