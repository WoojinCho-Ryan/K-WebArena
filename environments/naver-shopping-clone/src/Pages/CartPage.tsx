import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../Context/CartContext";
import { Trash2 } from "lucide-react";

const CartPage = () => {
    const { cart, removeFromCart, updateQuantity, totalPrice } = useCart();
    const navigate = useNavigate();

    return (
        <div className="max-w-4xl mx-auto py-8">
            <h1 className="text-3xl font-black text-gray-900 mb-8 pb-4 border-b-2 border-gray-900">장바구니</h1>

            {cart.length === 0 ? (
                <div className="text-center py-20 bg-gray-50 rounded-2xl border border-dashed border-gray-300">
                    <p className="text-gray-500 mb-6 text-lg font-medium">장바구니에 담긴 상품이 없습니다.</p>
                    <Link
                        to="/"
                        className="inline-block bg-[#03C75A] text-white px-8 py-3 rounded-full font-bold hover:bg-[#02A44B] transition shadow-md"
                        data-testid="go-shopping-btn"
                    >
                        쇼핑하러 가기
                    </Link>
                </div>
            ) : (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                    <ul className="divide-y divide-gray-100">
                        {cart.map((item) => (
                            <li key={item.id} className="p-6 flex items-start gap-6 hover:bg-gray-50 transition" data-testid={`cart-item-${item.id}`}>
                                <img src={item.product.thumbnail} alt={item.product.title} className="w-24 h-24 object-cover rounded-xl border border-gray-100 bg-white" />
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-bold text-lg text-gray-900 mb-1 truncate">{item.product.title}</h3>
                                    <p className="text-sm text-gray-500 mb-4 font-medium flex gap-2">
                                        {item.selectedColor && <span className="bg-gray-100 px-2.5 py-1 rounded-md">기본 옵션: {item.selectedColor}</span>}
                                        {item.selectedStorage && <span className="bg-gray-100 px-2.5 py-1 rounded-md">추가 옵션: {item.selectedStorage}</span>}
                                    </p>
                                    <div className="flex items-center gap-4">
                                        <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden h-9">
                                            <button
                                                className="px-3 bg-gray-50 hover:bg-gray-100 text-gray-600 font-bold border-r border-gray-300"
                                                onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                                disabled={item.quantity <= 1}
                                                aria-label="수량 감소"
                                                data-testid={`decrease-qty-${item.id}`}
                                            >
                                                -
                                            </button>
                                            <span className="px-4 text-sm font-semibold w-12 text-center" data-testid={`qty-${item.id}`}>{item.quantity}</span>
                                            <button
                                                className="px-3 bg-gray-50 hover:bg-gray-100 text-gray-600 font-bold border-l border-gray-300"
                                                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                                aria-label="수량 증가"
                                                data-testid={`increase-qty-${item.id}`}
                                            >
                                                +
                                            </button>
                                        </div>
                                    </div>
                                </div>
                                <div className="text-right flex flex-col justify-between h-full py-1">
                                    <button
                                        onClick={() => removeFromCart(item.id)}
                                        className="text-gray-400 hover:text-red-500 transition p-2 rounded-full hover:bg-red-50 ml-auto mb-4"
                                        aria-label="상품 삭제"
                                        data-testid={`remove-item-${item.id}`}
                                    >
                                        <Trash2 className="w-5 h-5" />
                                    </button>
                                    <div className="text-xl font-extrabold text-[#03C75A]">
                                        {(item.product.price * item.quantity).toLocaleString()}원
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>

                    <div className="bg-gray-50 p-8 border-t border-gray-200">
                        <div className="flex justify-between items-center mb-6">
                            <span className="text-lg font-bold text-gray-700">총 결제예상금액</span>
                            <span className="text-3xl font-black text-[#03C75A]" data-testid="total-price">
                                {totalPrice.toLocaleString()}원
                            </span>
                        </div>
                        <button
                            className="w-full bg-[#03C75A] hover:bg-[#02A44B] text-white py-4 rounded-xl text-lg font-bold transition shadow-lg shadow-green-100"
                            data-testid="checkout-btn"
                            onClick={() => navigate("/checkout")}
                        >
                            결제하기
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CartPage;
