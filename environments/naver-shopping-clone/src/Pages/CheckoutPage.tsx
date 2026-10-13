import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../Context/CartContext";

type PayMethod = "card" | "bank" | "kakao" | "naver";

const PAY_METHODS: { value: PayMethod; label: string; icon: string }[] = [
    { value: "card", label: "신용/체크카드", icon: "💳" },
    { value: "bank", label: "계좌이체", icon: "🏦" },
    { value: "kakao", label: "카카오페이", icon: "🟡" },
    { value: "naver", label: "네이버페이", icon: "🟢" },
];

const CheckoutPage = () => {
    const { cart, totalPrice } = useCart();
    const navigate = useNavigate();

    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [address, setAddress] = useState("");
    const [addressDetail, setAddressDetail] = useState("");
    const [payMethod, setPayMethod] = useState<PayMethod>("card");
    const [submitted, setSubmitted] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    if (cart.length === 0 && !submitted) {
        return (
            <div className="max-w-4xl mx-auto py-16 text-center">
                <p className="text-gray-500 text-lg mb-4">장바구니가 비어 있습니다.</p>
                <button
                    onClick={() => navigate("/")}
                    className="bg-[#03C75A] text-white px-6 py-3 rounded-full font-bold hover:bg-[#02A44B]"
                    data-testid="go-shopping-from-checkout"
                >
                    쇼핑하러 가기
                </button>
            </div>
        );
    }

    if (submitted) {
        return (
            <div className="max-w-lg mx-auto py-24 text-center" data-testid="order-complete">
                <div className="text-6xl mb-6">✅</div>
                <h2 className="text-2xl font-black text-gray-900 mb-2">주문이 완료되었습니다!</h2>
                <p className="text-gray-500 mb-8">
                    {name}님의 주문이 정상적으로 접수되었습니다.<br />
                    배송지: {address} {addressDetail}
                </p>
                <button
                    onClick={() => navigate("/")}
                    className="bg-[#03C75A] text-white px-8 py-3 rounded-full font-bold hover:bg-[#02A44B] shadow-md"
                    data-testid="continue-shopping-btn"
                >
                    쇼핑 계속하기
                </button>
            </div>
        );
    }

    const validate = () => {
        const e: Record<string, string> = {};
        if (!name.trim()) e.name = "이름을 입력해주세요.";
        if (!phone.trim()) e.phone = "연락처를 입력해주세요.";
        if (!address.trim()) e.address = "주소를 입력해주세요.";
        return e;
    };

    const handleOrder = () => {
        const e = validate();
        if (Object.keys(e).length > 0) { setErrors(e); return; }
        setErrors({});
        setSubmitted(true);
    };

    const shippingFee = totalPrice >= 50000 ? 0 : 3000;

    return (
        <div className="max-w-4xl mx-auto py-8" data-testid="checkout-page">
            <h1 className="text-3xl font-black text-gray-900 mb-8 pb-4 border-b-2 border-gray-900">주문/결제</h1>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left: Delivery + Payment */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Delivery Info */}
                    <section className="bg-white rounded-2xl border border-gray-200 p-6">
                        <h2 className="text-lg font-bold text-gray-900 mb-4">배송지 정보</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">받는 분 이름</label>
                                <input
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="이름을 입력하세요"
                                    className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#03C75A]"
                                    data-testid="checkout-name-input"
                                />
                                {errors.name && <p className="text-red-500 text-xs mt-1" data-testid="name-error">{errors.name}</p>}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">연락처</label>
                                <input
                                    type="tel"
                                    value={phone}
                                    onChange={(e) => setPhone(e.target.value)}
                                    placeholder="010-0000-0000"
                                    className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#03C75A]"
                                    data-testid="checkout-phone-input"
                                />
                                {errors.phone && <p className="text-red-500 text-xs mt-1" data-testid="phone-error">{errors.phone}</p>}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">주소</label>
                                <input
                                    type="text"
                                    value={address}
                                    onChange={(e) => setAddress(e.target.value)}
                                    placeholder="도로명 주소를 입력하세요"
                                    className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#03C75A] mb-2"
                                    data-testid="checkout-address-input"
                                />
                                <input
                                    type="text"
                                    value={addressDetail}
                                    onChange={(e) => setAddressDetail(e.target.value)}
                                    placeholder="상세 주소 (동/호수 등)"
                                    className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#03C75A]"
                                    data-testid="checkout-address-detail-input"
                                />
                                {errors.address && <p className="text-red-500 text-xs mt-1" data-testid="address-error">{errors.address}</p>}
                            </div>
                        </div>
                    </section>

                    {/* Payment Method */}
                    <section className="bg-white rounded-2xl border border-gray-200 p-6">
                        <h2 className="text-lg font-bold text-gray-900 mb-4">결제 수단</h2>
                        <div className="grid grid-cols-2 gap-3" data-testid="pay-method-group">
                            {PAY_METHODS.map((method) => (
                                <button
                                    key={method.value}
                                    onClick={() => setPayMethod(method.value)}
                                    className={`flex items-center gap-3 p-3 rounded-xl border-2 text-sm font-medium transition-all ${
                                        payMethod === method.value
                                            ? "border-[#03C75A] bg-green-50 text-[#03C75A]"
                                            : "border-gray-200 text-gray-700 hover:border-gray-300"
                                    }`}
                                    data-testid={`pay-method-${method.value}`}
                                >
                                    <span className="text-xl">{method.icon}</span>
                                    {method.label}
                                </button>
                            ))}
                        </div>
                    </section>
                </div>

                {/* Right: Order Summary */}
                <div className="lg:col-span-1">
                    <div className="bg-white rounded-2xl border border-gray-200 p-6 sticky top-24">
                        <h2 className="text-lg font-bold text-gray-900 mb-4">주문 상품</h2>
                        <ul className="space-y-3 mb-4" data-testid="checkout-item-list">
                            {cart.map((item) => (
                                <li key={item.id} className="flex items-center gap-3" data-testid={`checkout-item-${item.id}`}>
                                    <img
                                        src={item.product.thumbnail}
                                        alt={item.product.title}
                                        className="w-12 h-12 object-cover rounded-lg border border-gray-100"
                                    />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-gray-800 truncate">{item.product.title}</p>
                                        {item.selectedColor && <p className="text-xs text-gray-500">{item.selectedColor}</p>}
                                        {item.selectedStorage && <p className="text-xs text-gray-500">{item.selectedStorage}</p>}
                                        <p className="text-xs text-gray-500">수량 {item.quantity}</p>
                                    </div>
                                    <p className="text-sm font-bold text-gray-900 flex-shrink-0">
                                        {(item.product.price * item.quantity).toLocaleString()}원
                                    </p>
                                </li>
                            ))}
                        </ul>

                        <div className="border-t border-gray-100 pt-4 space-y-2 text-sm">
                            <div className="flex justify-between text-gray-600">
                                <span>상품금액</span>
                                <span data-testid="checkout-subtotal">{totalPrice.toLocaleString()}원</span>
                            </div>
                            <div className="flex justify-between text-gray-600">
                                <span>배송비</span>
                                <span data-testid="checkout-shipping">
                                    {shippingFee === 0 ? <span className="text-[#03C75A] font-medium">무료</span> : `${shippingFee.toLocaleString()}원`}
                                </span>
                            </div>
                            {shippingFee > 0 && (
                                <p className="text-xs text-gray-400">5만원 이상 구매 시 배송비 무료</p>
                            )}
                            <div className="flex justify-between font-black text-gray-900 text-lg border-t border-gray-200 pt-3 mt-1">
                                <span>총 결제금액</span>
                                <span className="text-[#03C75A]" data-testid="checkout-total">
                                    {(totalPrice + shippingFee).toLocaleString()}원
                                </span>
                            </div>
                        </div>

                        <button
                            onClick={handleOrder}
                            className="w-full mt-6 bg-[#03C75A] hover:bg-[#02A44B] text-white py-4 rounded-xl text-base font-bold transition shadow-lg shadow-green-100"
                            data-testid="place-order-btn"
                        >
                            결제하기
                        </button>
                        <p className="text-xs text-gray-400 text-center mt-3">
                            위 내용에 동의하고 결제를 진행합니다.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CheckoutPage;
