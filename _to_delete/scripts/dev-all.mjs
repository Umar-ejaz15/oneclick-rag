// Runs the dashboard (port 3000) and the demo website (port 3001) together. Works on Windows, macOS and Linux.
import { spawn } from "node:child_process";

const apps = [
  { name: "dashboard", color: "\x1b[34m" },
  { name: "demo-store", color: "\x1b[33m" },
];

const children = apps.map(({ name, color }) => {
  const child = spawn("npm", ["run", "dev", "-w", name], { shell: true, stdio: ["inherit", "pipe", "pipe"] });
  const prefix = `${color}[${name}]\x1b[0m `;
  const pipe = (stream, out) => stream.on("data", (d) => out.write(d.toString().split(/\r?\n/).filter(Boolean).map((l) => prefix + l).join("\n") + "\n"));
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  return child;
});

const stop = () => children.forEach((c) => c.kill());
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
