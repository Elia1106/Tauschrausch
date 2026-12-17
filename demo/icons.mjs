import { chromium } from "playwright";
const b = await chromium.launch();
for (const n of [192, 512]) {
  const p = await b.newPage({ viewport: { width: n, height: n } });
  await p.setContent(
    '<style>body{margin:0;background:#0a0a0a;display:grid;place-content:center;height:100vh}div{transform:rotate(-25deg)}i{display:block;width:48vw;height:8vw;margin:11vw;background:#ffffff;border-radius:8vw;position:relative}i:after{content:"";position:absolute;width:13vw;height:13vw;border-top:8vw solid #ffffff;border-right:8vw solid #ffffff;right:0;top:-6.5vw;transform:rotate(45deg)}i+i{transform:rotate(180deg)}</style><div><i></i><i></i></div>',
  );
  await p.screenshot({ path: "public/icon-" + n + ".png" });
}
await b.close();
