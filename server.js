const { tunnel: cloudflaredTunnel } = require("cloudflared")
const cookieParser = require("cookie-parser")
const socketIO = require("socket.io")
const config = require("./config")
const express = require("express")
const tarkine = require("tarkine")
const http = require('http')

const app = express()
const server = http.createServer(app)
const io = new socketIO.Server(server)
const PORT = process.env.PORT || config.port
global.remoteURL

global.IO = io

app.set("view engine", "html")
app.engine("html", tarkine.renderFile)
app.use(cookieParser())
app.use(express.urlencoded({ extended: false }))
app.use(express.static(__dirname + "/public"))
app.use(express.json())

app.use("/", require("./router"))

function startServer() {
    server.listen(PORT, async () => {
        const localURL = `http://localhost:${PORT}`
        remoteURL = await cloudflaredTunnel({
            "--url": localURL
        }).url

        console.log(`LOCAL  : ${localURL}`)
        console.log(`REMOTE : ${remoteURL}`)
    })
}

server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
        console.log(`\n⚠️  Port ${PORT} is already in use. Killing old process...\n`)
        try {
            const { execSync } = require("child_process")
            // Find and kill the process using the port (Windows)
            const result = execSync(`netstat -ano | findstr :${PORT}`).toString()
            const lines = result.trim().split("\n")
            const pids = new Set()
            lines.forEach(line => {
                if (line.includes("LISTENING")) {
                    const parts = line.trim().split(/\s+/)
                    const pid = parts[parts.length - 1]
                    if (pid && pid !== "0") pids.add(pid)
                }
            })
            pids.forEach(pid => {
                try {
                    execSync(`taskkill /PID ${pid} /F`)
                    console.log(`✅ Killed PID ${pid}`)
                } catch (_) {}
            })
        } catch (_) {}

        // Retry after short delay
        setTimeout(() => {
            server.close()
            startServer()
        }, 1500)
    } else {
        throw err
    }
})

startServer()