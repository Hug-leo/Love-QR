import { BrowserRouter, Routes, Route } from "react-router-dom";
import { CreatePage } from "./pages/CreatePage";
import { LovePage } from "./pages/LovePage";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<CreatePage />} />
        <Route path="/love" element={<LovePage />} />
      </Routes>
    </BrowserRouter>
  );
}
