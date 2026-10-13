document.addEventListener('DOMContentLoaded', () => {
    // Sidebar toggle functionality
    const menuToggle = document.getElementById('menuToggle');
    const sidebar = document.getElementById('sidebar');

    if (menuToggle && sidebar) {
        menuToggle.addEventListener('click', () => {
            sidebar.classList.toggle('collapsed');
        });
    }

    // Submenu accordion functionality
    const toggleLinks = document.querySelectorAll('.toggle-submenu');

    toggleLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const parentLi = link.parentElement;

            // Toggle current menu
            parentLi.classList.toggle('open');
        });
    });

    // 현재 페이지에 해당하는 메뉴 항목을 active/open 처리 (사이드바가 모든 페이지에서
    // 동일하므로, 활성 표시는 런타임에 현재 URL 기준으로 계산한다)
    (function highlightActive() {
        const path = (location.pathname.split('/').pop() || 'index.html').toLowerCase() || 'index.html';
        const links = document.querySelectorAll('#navList a[href]');
        let matched = false;
        links.forEach(a => {
            const href = (a.getAttribute('href') || '').toLowerCase();
            if (!href || href === '#') return;
            if (href.split('/').pop() !== path) return;
            matched = true;
            const submenuLi = a.closest('.submenu > li');
            if (submenuLi) submenuLi.classList.add('active');
            const navItem = a.closest('.nav-item');
            if (navItem) {
                navItem.classList.add('active');
                if (navItem.classList.contains('has-submenu')) navItem.classList.add('open');
            }
        });
        if (!matched) {
            const home = document.querySelector('#navList a[href="index.html"]');
            const li = home && home.closest('.nav-item');
            if (li) li.classList.add('active');
        }
    })();

    // Custom Select Logic
    const customSelects = document.querySelectorAll('.custom-select-wrapper');
    customSelects.forEach(wrapper => {
        const input = wrapper.querySelector('.custom-select-input');
        const dropdown = wrapper.querySelector('.custom-select-dropdown');
        if (!input || !dropdown) return;

        input.addEventListener('focus', () => { dropdown.classList.add('show'); });

        // Hide when clicked outside
        document.addEventListener('click', (e) => {
            if (!wrapper.contains(e.target)) dropdown.classList.remove('show');
        });

        const items = dropdown.querySelectorAll('.custom-select-item');
        items.forEach(item => {
            item.addEventListener('click', () => {
                input.value = item.innerText;
                dropdown.classList.remove('show');
            });
        });

        input.addEventListener('input', (e) => {
            const val = e.target.value.toLowerCase();
            items.forEach(item => {
                if (item.innerText.toLowerCase().includes(val)) {
                    item.style.display = 'block';
                } else {
                    item.style.display = 'none';
                }
            });
        });
    });

    // Custom Date Picker Logic
    const datePickers = document.querySelectorAll('.date-picker-wrapper');
    datePickers.forEach(wrapper => {
        const input = wrapper.querySelector('.date-picker-input');
        const dropdown = wrapper.querySelector('.date-picker-dropdown');
        const prevBtn = wrapper.querySelector('.cal-prev');
        const nextBtn = wrapper.querySelector('.cal-next');
        const monthLabel = wrapper.querySelector('.cal-month-label');
        const calGrid = wrapper.querySelector('.calendar-grid');

        if (!input || !dropdown) return;

        let currentDate = new Date(2026, 2, 1); // March 2026

        const renderCalendar = () => {
            monthLabel.innerText = `${currentDate.getFullYear()}년 ${currentDate.getMonth() + 1}월`;

            const firstDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();
            const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();

            let html = `
                <div class="cal-day-header">일</div><div class="cal-day-header">월</div><div class="cal-day-header">화</div>
                <div class="cal-day-header">수</div><div class="cal-day-header">목</div><div class="cal-day-header">금</div><div class="cal-day-header">토</div>
            `;

            for (let i = 0; i < firstDay; i++) html += `<div></div>`;
            for (let i = 1; i <= daysInMonth; i++) {
                html += `<div class="cal-day">${i}</div>`;
            }

            calGrid.innerHTML = html;

            const dayEls = calGrid.querySelectorAll('.cal-day');
            dayEls.forEach(el => {
                el.addEventListener('click', () => {
                    const d = el.innerText.padStart(2, '0');
                    const m = String(currentDate.getMonth() + 1).padStart(2, '0');
                    input.value = `${currentDate.getFullYear()}-${m}-${d}`;
                    dropdown.classList.remove('show');
                });
            });
        };

        input.addEventListener('focus', () => {
            dropdown.classList.add('show');
            renderCalendar();
        });

        document.addEventListener('click', (e) => {
            if (!wrapper.contains(e.target)) dropdown.classList.remove('show');
        });

        if (prevBtn) prevBtn.addEventListener('click', (e) => { e.preventDefault(); currentDate.setMonth(currentDate.getMonth() - 1); renderCalendar(); });
        if (nextBtn) nextBtn.addEventListener('click', (e) => { e.preventDefault(); currentDate.setMonth(currentDate.getMonth() + 1); renderCalendar(); });
    });

    // Collapsible Logic
    const collapsibles = document.querySelectorAll('.collapsible-header');
    collapsibles.forEach(header => {
        header.addEventListener('click', () => {
            header.classList.toggle('open');
            const content = header.nextElementSibling;
            if (header.classList.contains('open')) {
                content.style.display = 'block';
            } else {
                content.style.display = 'none';
            }
        });
    });
});
