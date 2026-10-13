import { Routes, Route } from "react-router-dom";
import MainLayout from "./Layout/MainLayout";
import SearchPage from "./Pages/SearchPage";
import ProductDetailPage from "./Pages/ProductDetailPage";
import CartPage from "./Pages/CartPage";
import CheckoutPage from "./Pages/CheckoutPage";

function App() {
  return (
    <MainLayout>
      <Routes>
        <Route path="/" element={<SearchPage />} />
        <Route path="/product/:id" element={<ProductDetailPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
      </Routes>
    </MainLayout>
  );
}

export default App;
