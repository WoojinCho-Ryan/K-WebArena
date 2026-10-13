import React, { useState, useEffect, useCallback } from 'react';
import './Timetable.css';

const days = ['월', '화', '수', '목', '금', '토', '일'];
const timeSlots = Array.from({ length: 16 }, (_, i) => i); // 8:00 ~ 23:00

// ─── 강의평 태그 집계 (3축: 부담/과제/조모임) ──────────────────────────────────
// 태그는 리뷰별로 각 축에서 1개씩 붙는다. 과목 단위로는 축별 "다수결"로 대표 태그를
// 정한다(동점이면 축 표준순서에서 앞선 값 우선 → 결정적). 강의평이 없거나 태그가
// 하나도 없는 과목은 대표 태그 없음(null)으로 태그 필터 대상에서 제외된다.
const TAG_AXES = {
    부담: ['널널함', '보통', '빡셈'],
    과제: ['과제없음', '과제보통', '과제많음'],
    조모임: ['조모임없음', '조모임있음', '조모임많음'],
};
const TAG_TO_AXIS = {};
Object.entries(TAG_AXES).forEach(([axis, vals]) => vals.forEach(v => { TAG_TO_AXIS[v] = axis; }));
const ALL_TAGS = Object.values(TAG_AXES).flat();

function aggregateTags(reviews) {
    const counts = {};
    (reviews || []).forEach(r => (r.tags || []).forEach(t => { counts[t] = (counts[t] || 0) + 1; }));
    const dominant = {};
    let any = false;
    for (const [axis, vals] of Object.entries(TAG_AXES)) {
        let best = null, bestC = 0;
        for (const v of vals) { // 표준순서로 순회 → strict > 라 동점 시 앞선 값 유지
            const c = counts[v] || 0;
            if (c > bestC) { bestC = c; best = v; }
        }
        if (best) { dominant[axis] = best; any = true; }
    }
    return any ? { dominant, counts } : null;
}

// ─── 별점 컴포넌트 ────────────────────────────────────────────────────────────
function StarRating({ rating, size = 14 }) {
    const r = rating ?? 0;
    const stars = [];
    for (let i = 1; i <= 5; i++) {
        const fill = Math.min(1, Math.max(0, r - (i - 1)));
        const q = Math.round(fill / 0.2) * 0.2; // 0.2 단위로 양자화
        const pct = Math.round(q * 100);

        if (pct >= 100) {
            stars.push(<span key={i} style={{ color: '#f5a623', fontSize: size }}>★</span>);
        } else if (pct <= 0) {
            stars.push(<span key={i} style={{ color: '#ddd', fontSize: size }}>★</span>);
        } else {
            stars.push(
                <span key={i} style={{
                    fontSize: size,
                    background: `linear-gradient(to right, #f5a623 ${pct}%, #ddd ${pct}%)`,
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text',
                }}>★</span>
            );
        }
    }
    return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
            {stars}
            <span style={{ marginLeft: 4, fontSize: size - 1, color: rating == null ? '#bbb' : '#666' }}>
                {r.toFixed(1)}
            </span>
        </span>
    );
}

// ─── 토스트 알림 ──────────────────────────────────────────────────────────────
function Toast({ message, onClose }) {
    if (!message) return null;
    return (
        <div
            role="alertdialog"
            aria-modal="true"
            aria-label={message}
            style={{
                position: 'fixed', top: '50%', left: '50%',
                transform: 'translate(-50%, -50%)',
                background: '#fff', border: '1px solid #ccc',
                borderRadius: 8, padding: '24px 32px',
                boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
                zIndex: 9999, textAlign: 'center', minWidth: 240,
            }}
        >
            <p style={{ margin: '0 0 16px', fontSize: 15 }}>{message}</p>
            <button
                aria-label="확인"
                onClick={onClose}
                style={{
                    padding: '8px 28px', background: '#e54459',
                    color: '#fff', border: 'none', borderRadius: 6,
                    cursor: 'pointer', fontSize: 14, fontWeight: 'bold',
                }}
            >
                확인
            </button>
        </div>
    );
}

// ─── 확인 모달 (삭제 확인용) ───────────────────────────────────────────────────
function ConfirmModal({ message, onConfirm, onCancel }) {
    if (!message) return null;
    return (
        <div
            role="alertdialog"
            aria-modal="true"
            aria-label={message}
            style={{
                position: 'fixed', top: '50%', left: '50%',
                transform: 'translate(-50%, -50%)',
                background: '#fff', border: '1px solid #ccc',
                borderRadius: 8, padding: '24px 32px',
                boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
                zIndex: 9999, textAlign: 'center', minWidth: 240,
            }}
        >
            <p style={{ margin: '0 0 16px', fontSize: 15 }}>{message}</p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                <button
                    aria-label="확인"
                    onClick={onConfirm}
                    style={{
                        padding: '8px 28px', background: '#e54459',
                        color: '#fff', border: 'none', borderRadius: 6,
                        cursor: 'pointer', fontSize: 14, fontWeight: 'bold',
                    }}
                >
                    확인
                </button>
                <button
                    aria-label="취소"
                    onClick={onCancel}
                    style={{
                        padding: '8px 28px', background: '#f0f0f0',
                        color: '#333', border: 'none', borderRadius: 6,
                        cursor: 'pointer', fontSize: 14,
                    }}
                >
                    취소
                </button>
            </div>
        </div>
    );
}

// ─── 리뷰 모달 ────────────────────────────────────────────────────────────────
function ReviewModal({ reviewData, onClose }) {
    if (!reviewData) return null;
    const { course_name, professor, dept, avg_rating, reviews, aggTags } = reviewData;

    return (
        <div className="review-modal-overlay" onClick={onClose}>
            <div className="review-modal" onClick={e => e.stopPropagation()}>
                <button className="review-modal-close" onClick={onClose}>✕</button>
                <div className="review-modal-header">
                    <h3>{course_name}</h3>
                    <p className="review-modal-meta">{dept} · {professor}</p>
                    <div className="review-modal-rating">
                        <StarRating rating={avg_rating} size={20} />
                        <span className="review-count">({reviews.length}개 리뷰)</span>
                    </div>
                    {aggTags && (
                        <div className="review-agg-tags" aria-label="강의평 대표 태그">
                            {Object.keys(TAG_AXES).map(axis => aggTags.dominant[axis] && (
                                <span key={axis} className="agg-tag">{aggTags.dominant[axis]}</span>
                            ))}
                        </div>
                    )}
                </div>
                <div className="review-list">
                    {reviews.length === 0 ? (
                        <p style={{ color: '#aaa', textAlign: 'center', padding: 20 }}>등록된 강의평이 없습니다.</p>
                    ) : (
                        reviews.map((r, i) => (
                            <div key={i} className="review-item">
                                <div className="review-item-header">
                                    <StarRating rating={r.rating} size={13} />
                                    {r.semester && (
                                        <span className="review-semester">{r.semester}</span>
                                    )}
                                </div>
                                {r.tags && r.tags.length > 0 && (
                                    <div className="review-tags">
                                        {r.tags.map((tag, ti) => (
                                            <span key={ti} className="review-tag">{tag}</span>
                                        ))}
                                    </div>
                                )}
                                <p className="review-text" role="article" aria-label={r.text}>{r.text}</p>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}

// ─── 메인 컴포넌트 ────────────────────────────────────────────────────────────
function Timetable() {
    const [allCourses, setAllCourses] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [searchResults, setSearchResults] = useState([]);
    const [hasSearched, setHasSearched] = useState(false);

    // Filters
    const [keyword, setKeyword] = useState('');
    const [deptFilter, setDeptFilter] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [tagFilters, setTagFilters] = useState([]);   // 선택된 강의평 태그(널널함 등)
    const [sortBy, setSortBy] = useState('');           // '' | 'rating_desc' | 'rating_asc'

    // User timetable
    const [myCourses, setMyCourses] = useState([]);

    // Reviews
    const [reviewsMap, setReviewsMap] = useState({});       // "과목명||교수명" → reviewData
    const [selectedReview, setSelectedReview] = useState(null); // 모달에 표시할 리뷰

    // 알림 모달
    const [toastMsg, setToastMsg] = useState(null);
    const [confirmState, setConfirmState] = useState(null); // { message, onConfirm }

    const showToast = (msg) => setToastMsg(msg);
    const showConfirm = (msg) => new Promise(resolve => {
        setConfirmState({ message: msg, onConfirm: () => { setConfirmState(null); resolve(true); }, onCancel: () => { setConfirmState(null); resolve(false); } });
    });

    useEffect(() => {
        fetch('/timetable_data.json')
            .then(res => res.json())
            .then(data => {
                setAllCourses(data);
                const depts = [...new Set(data.map(c => c.dept).filter(Boolean))].sort();
                setDepartments(depts);
                setHasSearched(true);
                setSearchResults(data.slice(0, 50));
            })
            .catch(err => console.error("데이터 로드 실패:", err));

        fetch('/lecture_reviews_data.json')
            .then(res => res.json())
            .then(data => {
                const map = {};
                data.forEach(r => {
                    const key = `${r.course_name}||${r.professor}`;
                    map[key] = { ...r, aggTags: aggregateTags(r.reviews) };
                });
                setReviewsMap(map);
            })
            .catch(err => console.error("강의평 로드 실패:", err));

        const saved = localStorage.getItem('my_timetable');
        if (saved) {
            setMyCourses(JSON.parse(saved));
        }
    }, []);

    const getReview = (course) => {
        const key = `${course.course_name}||${course.professor}`;
        return reviewsMap[key] || {
            course_name: course.course_name,
            professor: course.professor,
            dept: course.dept,
            avg_rating: null,
            reviews: [],
            aggTags: null,
        };
    };

    const searchCourses = useCallback(() => {
        let results = allCourses;

        if (keyword.trim()) {
            const kws = keyword.toLowerCase().split(/\s+/);
            results = results.filter(c =>
                kws.every(kw =>
                    (c.course_name && c.course_name.toLowerCase().includes(kw)) ||
                    (c.professor && c.professor.toLowerCase().includes(kw)) ||
                    (c.course_code && c.course_code.toLowerCase().includes(kw))
                )
            );
        }

        if (deptFilter) results = results.filter(c => c.dept === deptFilter);
        if (typeFilter) results = results.filter(c => c.classification === typeFilter);

        // 강의평 태그 필터: 과목의 축별 대표 태그가 선택 태그와 일치해야 함(선택 여러 개면 AND)
        if (tagFilters.length) {
            results = results.filter(c => {
                const agg = reviewsMap[`${c.course_name}||${c.professor}`]?.aggTags;
                if (!agg) return false;
                return tagFilters.every(t => agg.dominant[TAG_TO_AXIS[t]] === t);
            });
        }

        // 정렬: 별점순(동점이면 강의명 가나다순). 강의평 없는 과목(별점 없음)은 뒤로.
        if (sortBy === 'rating_desc' || sortBy === 'rating_asc') {
            const ratingOf = (c) => {
                const v = reviewsMap[`${c.course_name}||${c.professor}`]?.avg_rating;
                return (typeof v === 'number') ? v : null;
            };
            const dir = sortBy === 'rating_desc' ? -1 : 1;
            results = [...results].sort((a, b) => {
                const ra = ratingOf(a), rb = ratingOf(b);
                if (ra == null && rb == null) return (a.course_name || '').localeCompare(b.course_name || '', 'ko');
                if (ra == null) return 1;   // 별점 없음은 항상 뒤로
                if (rb == null) return -1;
                if (ra !== rb) return dir * (ra - rb);
                return (a.course_name || '').localeCompare(b.course_name || '', 'ko'); // 동점 → 가나다순
            });
        }

        setHasSearched(true);
        setSearchResults(results);
    }, [allCourses, keyword, deptFilter, typeFilter, tagFilters, sortBy, reviewsMap]);

    // 태그 필터/정렬만 바꿔도 이미 검색한 상태면 즉시 반영
    useEffect(() => {
        if (hasSearched) searchCourses();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tagFilters, sortBy]);

    const toggleTag = (t) => {
        setTagFilters(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]);
    };

    const addCourse = (course) => {
        if (myCourses.find(c => c.id === course.id)) {
            showToast('이미 담은 강의입니다.');
            return;
        }

        let newTime;
        try { newTime = JSON.parse(course.time_json); } catch(e) {}

        if (newTime && newTime.length > 0) {
            for (let existing of myCourses) {
                let eTime;
                try { eTime = JSON.parse(existing.time_json); } catch(e) {}
                if (!eTime) continue;

                for (let n_slot of newTime) {
                    for (let e_slot of eTime) {
                        if (n_slot.day === e_slot.day) {
                            if (n_slot.start_min < e_slot.end_min && n_slot.end_min > e_slot.start_min) {
                                showToast(`시간표가 겹칩니다! (${existing.course_name})`);
                                return;
                            }
                        }
                    }
                }
            }
        }

        const updated = [...myCourses, course];
        setMyCourses(updated);
        localStorage.setItem('my_timetable', JSON.stringify(updated));
        showToast('시간표에 추가되었습니다.');
    };

    const removeCourse = async (id) => {
        const ok = await showConfirm('삭제하시겠습니까?');
        if (!ok) return;
        const updated = myCourses.filter(c => c.id !== id);
        setMyCourses(updated);
        localStorage.setItem('my_timetable', JSON.stringify(updated));
    };

    return (
        <div className="timetable-container">
            {/* 리뷰 모달 */}
            <Toast message={toastMsg} onClose={() => setToastMsg(null)} />
            <ConfirmModal
                message={confirmState?.message}
                onConfirm={confirmState?.onConfirm}
                onCancel={confirmState?.onCancel}
            />
            {selectedReview && (
                <ReviewModal reviewData={selectedReview} onClose={() => setSelectedReview(null)} />
            )}

            {/* 시간표 그리드 */}
            <div className="timetable-grid-area">
                <div className="tt-header">
                    <h2>2026학년도 1학기 시간표</h2>
                </div>
                <div className="grid-wrapper" id="timetableGrid">
                    <div className="grid-cell grid-header" style={{ gridColumn: 1, gridRow: 1 }}></div>
                    {days.map((d, index) => (
                        <div key={d} className="grid-cell grid-header" style={{ gridColumn: index + 2, gridRow: 1, color: d === '토' || d === '일' ? '#d32f2f' : 'inherit' }}>{d}</div>
                    ))}

                    {timeSlots.map(time => {
                        const start_h = 8 + time;
                        const end_h = start_h + 1;
                        const rowIdx = time + 2;
                        return (
                            <React.Fragment key={time}>
                                <div className="grid-cell grid-time" style={{ gridColumn: 1, gridRow: rowIdx }}>
                                    {String(start_h % 24).padStart(2, '0')}:00
                                    <br />~<br />
                                    {String(end_h % 24).padStart(2, '0')}:00
                                </div>
                                {days.map((day, dIdx) => (
                                    <div key={`${day}-${time}`} className="grid-cell" style={{ gridColumn: dIdx + 2, gridRow: rowIdx, position: 'relative' }}></div>
                                ))}
                            </React.Fragment>
                        );
                    })}

                    {/* 요일별 오버레이: 16시간(8:00~24:00) 전체를 덮는 relative 컨테이너 안에 블록을 absolute로 배치 */}
                    {days.map((day, dIdx) => {
                        const GRID_START_MIN = 480; // 8:00
                        const CELL_HEIGHT_PX = 60;  // 1시간 = 60px (grid-template-rows와 일치)
                        const PX_PER_MIN = CELL_HEIGHT_PX / 60;

                        const blocksForDay = myCourses.flatMap((course, idx) => {
                            let parsedTime;
                            try { parsedTime = JSON.parse(course.time_json); } catch(e) { return []; }
                            if (!parsedTime) return [];

                            const review = getReview(course);
                            const colorClass = `color-${idx % 10}`;

                            return parsedTime
                                .filter(slot => slot.day === day && slot.start_min != null && slot.end_min != null)
                                .map((slot, sIdx) => {
                                    const topPx = (slot.start_min - GRID_START_MIN) * PX_PER_MIN;
                                    const heightPx = (slot.end_min - slot.start_min) * PX_PER_MIN;

                                    return (
                                        <div
                                            key={`${course.id}-${sIdx}`}
                                            className={`course-block ${colorClass}`}
                                            style={{
                                                position: 'absolute',
                                                top: topPx,
                                                height: heightPx,
                                                left: 2,
                                                right: 2,
                                                zIndex: 10,
                                                padding: '4px 6px',
                                                borderRadius: '4px',
                                                fontSize: '11px',
                                                overflow: 'hidden',
                                                boxShadow: '0 1px 3px rgba(0,0,0,0.15)',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                cursor: 'pointer',
                                                boxSizing: 'border-box',
                                            }}
                                            onClick={() => setSelectedReview(review)}
                                            title={`강의평 보기 (${review.avg_rating?.toFixed(1) ?? '0.0'}점)`}
                                        >
                                            <span style={{ fontWeight: 'bold', fontSize: '11px', marginBottom: '1px', lineHeight: 1.2 }}>{course.course_name}</span>
                                            <span style={{ opacity: 0.85, fontSize: '10px' }}>{course.professor}</span>
                                            <span style={{ marginTop: 'auto', paddingTop: 2 }}>
                                                <StarRating rating={review.avg_rating} size={10} />
                                            </span>
                                            <button
                                                onClick={e => { e.stopPropagation(); removeCourse(course.id); }}
                                                aria-label={`${course.course_name} 삭제`}
                                                className="remove-btn"
                                                style={{
                                                    position: 'absolute', top: 3, right: 3, background: 'rgba(0,0,0,0.2)',
                                                    borderRadius: '50%', width: 16, height: 16, textAlign: 'center',
                                                    lineHeight: '14px', cursor: 'pointer', display: 'block', color: 'white',
                                                    border: 'none', padding: 0, fontSize: '11px'
                                                }}
                                            >✕</button>
                                        </div>
                                    );
                                });
                        });

                        if (blocksForDay.length === 0) return null;

                        return (
                            <div
                                key={`overlay-${day}`}
                                style={{
                                    gridColumn: dIdx + 2,
                                    gridRow: '2 / 18',
                                    position: 'relative',
                                    pointerEvents: 'none',
                                    zIndex: 5,
                                }}
                            >
                                <div style={{ position: 'relative', height: '100%', pointerEvents: 'auto' }}>
                                    {blocksForDay}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* 강의 검색 목록 */}
            <div className="timetable-list-area">
                <div className="tt-header">
                    <h2>강의 목록 검색</h2>
                </div>
                <div className="search-box" role="search" aria-label="강의 검색">
                    <select id="typeFilter" aria-label="교과구분 필터" style={{ width: 140 }} value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
                        <option value="">교과구분 (전체)</option>
                        <option value="전필">전공필수</option>
                        <option value="전선">전공선택</option>
                        <option value="교양">교양</option>
                        <option value="일선">교양선택</option>
                        <option value="공통">공통</option>
                        <option value="교직">교직</option>
                        <option value="논문">논문</option>
                    </select>
                    <select id="deptFilter" aria-label="개설학과 필터" style={{ width: 200 }} value={deptFilter} onChange={e => setDeptFilter(e.target.value)}>
                        <option value="">개설학과 (전체)</option>
                        {departments.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                    <input
                        id="searchInput"
                        aria-label="강의명 또는 교수명 검색"
                        type="search"
                        placeholder="강의명, 교수명 검색"
                        value={keyword}
                        onChange={e => setKeyword(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && searchCourses()}
                    />
                    <select id="sortFilter" aria-label="정렬" style={{ width: 140 }} value={sortBy} onChange={e => setSortBy(e.target.value)}>
                        <option value="">정렬 (기본)</option>
                        <option value="rating_desc">별점 높은순</option>
                        <option value="rating_asc">별점 낮은순</option>
                    </select>
                    <button id="btnSearch" className="btn-search" aria-label="강의 검색" onClick={searchCourses}>검색</button>
                </div>

                <div className="tag-filter-bar" role="group" aria-label="강의평 태그 필터">
                    <span className="tag-filter-label">강의평 태그</span>
                    {Object.entries(TAG_AXES).map(([axis, vals]) => (
                        <span key={axis} className="tag-axis-group">
                            {vals.map(t => (
                                <button
                                    key={t}
                                    type="button"
                                    className={`tag-chip${tagFilters.includes(t) ? ' on' : ''}`}
                                    aria-pressed={tagFilters.includes(t)}
                                    aria-label={`${t} 태그 필터`}
                                    onClick={() => toggleTag(t)}
                                >{t}</button>
                            ))}
                        </span>
                    ))}
                    {tagFilters.length > 0 && (
                        <button type="button" className="tag-clear" aria-label="태그 필터 초기화" onClick={() => setTagFilters([])}>초기화</button>
                    )}
                </div>

                <div className="table-responsive">
                    <table className="course-table">
                        <thead>
                            <tr>
                                <th>구분</th>
                                <th>개설학과</th>
                                <th>학년</th>
                                <th>교과목번호</th>
                                <th style={{ textAlign: 'left' }}>교과목명</th>
                                <th style={{ textAlign: 'left' }}>담당교수</th>
                                <th>학점</th>
                                <th>수업교시</th>
                                <th>강의실</th>
                                <th>강의평</th>
                                <th style={{ textAlign: 'left' }}>비고</th>
                                <th>담기</th>
                            </tr>
                        </thead>
                        <tbody>
                            {!hasSearched ? (
                                <tr>
                                    <td colSpan="12" style={{ padding: 40, color: '#999', textAlign: 'center' }}>강의명 또는 교수명을 입력 후 조회 버튼을 누르세요.</td>
                                </tr>
                            ) : searchResults.length === 0 ? (
                                <tr>
                                    <td colSpan="12" style={{ padding: 40, color: '#999', textAlign: 'center' }}>검색 결과가 없습니다.</td>
                                </tr>
                            ) : (
                                searchResults.map(course => {
                                    let cls = course.classification || '기타';
                                    if (cls.length > 2) cls = cls.substring(0, 2);
                                    const review = getReview(course);

                                    return (
                                        <tr key={course.id}>
                                            <td><span style={{ background: '#e9ecef', padding: '4px 8px', borderRadius: '4px', fontSize: '11px' }}>{cls}</span></td>
                                            <td>{course.dept || '-'}</td>
                                            <td>{course.target_grade || ''}</td>
                                            <td style={{ fontFamily: 'monospace', fontSize: '12px' }}>{course.course_code}</td>
                                            <td style={{ textAlign: 'left', fontWeight: 'bold', maxWidth: 120, wordBreak: 'keep-all', whiteSpace: 'normal' }}>{course.course_name}</td>
                                            <td style={{ textAlign: 'left' }}>{course.professor}</td>
                                            <td>{course.credit}</td>
                                            <td style={{ fontSize: '11px', color: '#555' }} dangerouslySetInnerHTML={{ __html: (course.time_info || '').replace(/\//g, '<br>') }}></td>
                                            <td style={{ maxWidth: 80, wordBreak: 'break-all', whiteSpace: 'normal' }}>{course.location}</td>
                                            <td>
                                                <button
                                                    className="review-btn"
                                                    onClick={() => setSelectedReview(review)}
                                                    aria-label={`${course.course_name} 강의평 보기`}
                                                    title="강의평 보기"
                                                >
                                                    <StarRating rating={review.avg_rating} size={12} />
                                                </button>
                                                {review.aggTags && (
                                                    <div className="agg-tags" aria-label="강의평 태그">
                                                        {Object.keys(TAG_AXES).map(axis => review.aggTags.dominant[axis] && (
                                                            <span key={axis} className="agg-tag">{review.aggTags.dominant[axis]}</span>
                                                        ))}
                                                    </div>
                                                )}
                                            </td>
                                            <td style={{ textAlign: 'left', color: '#868e96', fontSize: '11px', minWidth: 220, whiteSpace: 'normal', lineHeight: 1.4 }} dangerouslySetInnerHTML={{ __html: (course.note || '').replace(/\|/g, '<br>') }}></td>
                                            <td>
                                                <button
                                                    style={{ padding: '6px 12px', background: '#4dabf7', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                                                    aria-label={`${course.course_name} (${course.dept || '교양'}) 담기`}
                                                    onClick={() => addCourse(course)}
                                                >
                                                    담기
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

export default Timetable;
