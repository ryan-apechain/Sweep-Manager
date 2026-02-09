import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import "@rainbow-me/rainbowkit/styles.css";

(BigInt.prototype as any).toJSON = function () {
  return this.toString();
};

createRoot(document.getElementById("root")!).render(<App />);
