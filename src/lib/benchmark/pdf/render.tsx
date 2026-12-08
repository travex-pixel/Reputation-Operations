import path from "node:path";
import { Font, renderToBuffer } from "@react-pdf/renderer";
import { BenchmarkReport } from "./BenchmarkReport";
import type { ReportModel } from "../report";

let registered = false;
function registerFonts() {
  if (registered) return;
  const dir = path.join(process.cwd(), "src/fonts/report");
  Font.register({
    family: "Instrument Sans",
    fonts: [
      { src: path.join(dir, "InstrumentSans-Regular.ttf"), fontWeight: 400 },
      { src: path.join(dir, "InstrumentSans-Medium.ttf"), fontWeight: 500 },
      { src: path.join(dir, "InstrumentSans-SemiBold.ttf"), fontWeight: 600 },
    ],
  });
  Font.register({
    family: "Instrument Serif",
    fonts: [
      { src: path.join(dir, "InstrumentSerif-Regular.ttf"), fontWeight: 400 },
      { src: path.join(dir, "InstrumentSerif-Italic.ttf"), fontWeight: 400, fontStyle: "italic" },
    ],
  });
  // Never break a business name or a figure across lines with a hyphen.
  Font.registerHyphenationCallback((word) => [word]);
  registered = true;
}

/** Render a report model to PDF bytes. Runs in Node (server route and CLI). */
export async function renderBenchmarkPdf(r: ReportModel): Promise<Buffer> {
  registerFonts();
  return renderToBuffer(<BenchmarkReport r={r} />);
}
