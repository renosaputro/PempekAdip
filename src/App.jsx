import { Route, Routes, useLocation } from "react-router-dom";
import { TransitionProvider } from "./transition.jsx";
import { CartProvider } from "./context/CartContext.jsx";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";
import GoFoodToast from "./components/GoFoodToast.jsx";
import ChatBot from "./components/ChatBot.jsx";
import PageAnimations from "./components/PageAnimations.jsx";
import Home from "./pages/Home.jsx";
import Menu from "./pages/Menu.jsx";
import About from "./pages/About.jsx";
import Order from "./pages/Order.jsx";
import Contact from "./pages/Contact.jsx";
import Cart from "./pages/Cart.jsx";
import Checkout from "./pages/Checkout.jsx";
import Payment from "./pages/Payment.jsx";
import Orders from "./pages/Orders.jsx";
import TrackOrder from "./pages/TrackOrder.jsx";
import Admin from "./pages/Admin.jsx";

function AppShell() {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith("/admin");

  if (isAdminRoute) {
    return (
      <Routes>
        <Route path="/admin/*" element={<Admin />} />
      </Routes>
    );
  }

  return (
    <>
      <Navbar />
      <PageAnimations>
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/menu" element={<Menu />} />
            <Route path="/cerita" element={<About />} />
            <Route path="/pesan" element={<Order />} />
            <Route path="/kontak" element={<Contact />} />
            <Route path="/keranjang" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/pembayaran/:orderId" element={<Payment />} />
            <Route path="/pesanan" element={<Orders />} />
            <Route path="/lacak" element={<TrackOrder />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </main>
        <Footer />
      </PageAnimations>
      <GoFoodToast />
      <ChatBot />
    </>
  );
}

export default function App() {
  return (
    <CartProvider>
      <TransitionProvider>
        <AppShell />
      </TransitionProvider>
    </CartProvider>
  );
}
