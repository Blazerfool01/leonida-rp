import { createRoot } from "react-dom/client";
import Campaign from "./campaign/campaign";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Campaign page is missing its root element.");
createRoot(root).render(<Campaign />);
