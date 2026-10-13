// 고객 문의 데이터
const mockQnA = [
    {
        "inquiry_id": "INQ_0001",
        "product_idx": 967,
        "product_name": "아이소닉 다용도 크로스백",
        "inquiry_type": "배송안내",
        "content": "방금 주문했는데, 오늘 발송 가능한가요? 급해서요.",
        "author": "ghw*****",
        "date": "2026.05.03 14:22",
        "status": "답변대기",
        "reply": ""
    },
    {
        "inquiry_id": "INQ_0002",
        "product_idx": 0,
        "product_name": "루미너스 스포츠 블루투스 이어폰",
        "inquiry_type": "교환/반품",
        "content": "박스가 찌그러져서 왔어요. 교환하고 싶은데 절차가 어떻게 되나요?",
        "author": "koo***",
        "date": "2026.05.03 11:05",
        "status": "답변대기",
        "reply": ""
    },
    {
        "inquiry_id": "INQ_0003",
        "product_idx": 1577,
        "product_name": "제나 프리미엄 스킨케어 세트",
        "inquiry_type": "상품안내",
        "content": "민감성 피부에도 사용 가능한가요? 성분표 확인하고 싶어요.",
        "author": "sen****",
        "date": "2026.05.02 09:30",
        "status": "답변완료",
        "reply": "네, 저자극 성분으로 민감성 피부에도 사용 가능합니다. 파라벤, 알코올 무첨가 제품입니다."
    },
    {
        "inquiry_id": "INQ_0004",
        "product_idx": 1578,
        "product_name": "코어핏 프로 스포츠 반팔티",
        "inquiry_type": "상품안내",
        "content": "사이즈가 어떻게 되나요? 키 175cm 몸무게 72kg인데 M이면 될까요?",
        "author": "jac*****",
        "date": "2026.05.01 16:45",
        "status": "답변완료",
        "reply": "175cm 72kg이시면 M 또는 L 추천드립니다. 타이트한 핏 원하시면 L 사이즈가 적합합니다."
    },
    {
        "inquiry_id": "INQ_0005",
        "product_idx": 1579,
        "product_name": "네이처그린 유기농 혼합 견과류",
        "inquiry_type": "기타문의",
        "content": "유통기한이 언제까지인가요? 선물용으로 구매하려고요.",
        "author": "nut****",
        "date": "2026.04.30 13:22",
        "status": "답변대기",
        "reply": ""
    },
    {
        "inquiry_id": "INQ_0006",
        "product_idx": 1580,
        "product_name": "클래식 레더 벨트 (브라운)",
        "inquiry_type": "교환/반품",
        "content": "주문한 색상이 사진과 많이 달라요. 교환 가능한가요?",
        "author": "bel****",
        "date": "2026.04.29 10:11",
        "status": "답변완료",
        "reply": "불편을 드려 죄송합니다. 교환 신청은 마이페이지 > 주문내역에서 교환 신청 버튼을 클릭해 주세요."
    },
    {
        "inquiry_id": "INQ_0007",
        "product_idx": 1581,
        "product_name": "홈카페 에스프레소 머신 미니",
        "inquiry_type": "배송안내",
        "content": "주문한 지 3일이 지났는데 아직 배송이 시작 안 됐어요. 확인 부탁드립니다.",
        "author": "cof*****",
        "date": "2026.04.28 18:03",
        "status": "답변완료",
        "reply": "확인해보니 물류센터 재고 부족으로 2-3일 지연되었습니다. 내일 발송 예정이며, 운송장 번호 문자 발송 드리겠습니다."
    },
    {
        "inquiry_id": "INQ_0008",
        "product_idx": 1582,
        "product_name": "비건 립스틱 세트 (5색)",
        "inquiry_type": "상품안내",
        "content": "지속력이 어느 정도 되나요? 마스크 묻어나지 않는지 궁금해요.",
        "author": "lip*****",
        "date": "2026.04.27 14:55",
        "status": "답변대기",
        "reply": ""
    },
    {
        "inquiry_id": "INQ_0009",
        "product_idx": 1583,
        "product_name": "스마트 와이어리스 이어버드 프로",
        "inquiry_type": "기타문의",
        "content": "갤럭시 폰이랑 호환되나요? 아이폰이랑도 연결 가능한지요.",
        "author": "ear****",
        "date": "2026.04.26 09:40",
        "status": "답변완료",
        "reply": "블루투스 5.3 기반으로 갤럭시, 아이폰 모두 호환됩니다. 멀티페어링 지원으로 2대 동시 연결도 가능합니다."
    },
    {
        "inquiry_id": "INQ_0010",
        "product_idx": 1584,
        "product_name": "프리미엄 라탄 수납바구니",
        "inquiry_type": "상품안내",
        "content": "실제 크기가 어떻게 되나요? 가로x세로x높이 치수 알려주세요.",
        "author": "bas*****",
        "date": "2026.04.25 11:20",
        "status": "답변대기",
        "reply": ""
    }
];
