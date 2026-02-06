document.addEventListener("DOMContentLoaded", () => {

    const SUPABASE_URL = 'https://rhrkzfwepkbvxzlwpdlm.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_uu90AFXHOe4n36HM6ZWKKQ_OCGc4hBF';
    const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

    const className = document.body.dataset.class;
    const container = document.getElementById("schedule");

    // ================= РОЗКЛАД ДЛЯ УЧНІВ =================
    async function loadSchedule() {
        if (!container || !className) return;

        const { data, error } = await supabaseClient
            .from('lessons')
            .select('*')
            .eq('class_name', className);

        if (error) {
            console.error(error);
            return;
        }

        renderSchedule(data);
    }
	
	const todayIndex = new Date().getDay(); 
    // 0 = неділя, 1 = понеділок ... 6 = субота

    const dayMap = {
        1: "Понеділок",
        2: "Вівторок",
        3: "Середа",
        4: "Четвер",
        5: "П'ятниця"
    };

    const todayName = dayMap[todayIndex]; // Назва сьогоднішнього навчального дня

    function renderSchedule(lessons) {
        container.innerHTML = "";

        if (!lessons || lessons.length === 0) {
            container.innerHTML = "<p>Розклад порожній.</p>";
            return;
        }
		
		const dayOrder = ["Понеділок", "Вівторок", "Середа", "Четвер", "П'ятниця"];

        function normalizeDay(str) {
            return str.replace(/['’ʼ`]/g, "'");
        }

        function timeToMinutes(timeStr) {
            if (!timeStr) return 0;
            const start = timeStr.split('-')[0].trim(); // беремо початок "08:30-09:15"
            const [h, m] = start.split(':').map(Number);
            return h * 60 + m;
        }


        const days = {};

        // Групування по днях
        lessons.forEach(item => {
            const day = normalizeDay(item.day);
            if (!days[day]) days[day] = [];
            days[day].push(item);
        });

        // Сортування днів по правильному порядку
        const sortedDays = Object.keys(days).sort((a, b) => {
            const indexA = dayOrder.indexOf(a);
            const indexB = dayOrder.indexOf(b);
            return (indexA === -1 ? 999 : indexA) - (indexB === -1 ? 999 : indexB);
        });
		
		function getLessonStatus(timeRange, lessonDay) {
            if (!timeRange) return "";

            // ❗ Якщо це не сьогодні — статусів бути не повинно
            if (lessonDay !== todayName) return "";

            const now = new Date();
            const currentMinutes = now.getHours() * 60 + now.getMinutes();

            const parts = timeRange.replace(/\s/g, "").split("-");
            if (parts.length !== 2) return "";

           const [startH, startM] = parts[0].split(":").map(Number);
            const [endH, endM] = parts[1].split(":").map(Number);

            const startMinutes = startH * 60 + startM;
            const endMinutes = endH * 60 + endM;

            // 🟢 Урок іде зараз
            if (currentMinutes >= startMinutes && currentMinutes <= endMinutes) {
                return "now";
            }

			// 🟡 За 5 хвилин до початку уроку (наприклад, старт 08:30, почне показувати з 08:25)
            if (currentMinutes >= (startMinutes - 5) && currentMinutes < startMinutes) {
                return "upcoming";
            }

            return "";
        }


        // Вивід
        sortedDays.forEach(day => {
        const dayDiv = document.createElement("div");
           dayDiv.className = "day";
		   
		   if (day === todayName) {
               dayDiv.classList.add("today");
           }
		   
           dayDiv.innerHTML = `
                <h2>
                    ${day}
                    ${day === todayName ? '<span class="today-badge">Сьогодні</span>' : ''}
                </h2>
           `;


            // Сортування уроків по часу
            days[day]
                .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time))
                .forEach(lesson => {

                const status = getLessonStatus(lesson.time, day);

                let statusLabel = "";
                if (status === "now") {
                    statusLabel = `<span class="lesson-status now">● Йде зараз</span>`;
				} else if (status === "upcoming") {
                    statusLabel = `<span class="lesson-status upcoming">● Скоро почнеться</span>`;
                } else if (status === "break") {
                    statusLabel = `<span class="lesson-status break">Перерва</span>`;
                }

                dayDiv.innerHTML += `
                    <div class="lesson ${status === "now" ? "current-lesson" : ""}">
                        <strong>${lesson.subject}</strong> 
                        <span>${lesson.time}</span>
                        ${statusLabel}
                        ${lesson.url ? `<a href="${lesson.url}" target="_blank" class="online-link">Онлайн урок</a>` : ''}
                    </div>
                `;
            });

        container.appendChild(dayDiv);

        });

    }

    loadSchedule();


    // ================= АДМІН ЛОГІН =================
    const ADMIN_PASSWORD = "1234";

    const loginBox = document.getElementById("adminLogin");
    const loginBtn = document.getElementById("loginBtn");
    const passwordInput = document.getElementById("adminPassword");
    const loginError = document.getElementById("loginError");
    const adminForm = document.getElementById("adminForm");
    const status = document.getElementById("status");

    if (loginBox && adminForm && loginBtn) {
        loginBtn.addEventListener("click", () => {
            if (passwordInput.value === ADMIN_PASSWORD) {
                sessionStorage.setItem("adminLogged", "true");
                loginBox.style.display = "none";
                adminForm.style.display = "block";
                if (loginError) loginError.textContent = "";
            } else {
                if (loginError) loginError.textContent = "Невірний пароль";
            }
        });
    }


   // ================= ФУНКЦІЯ ВИДАЛЕННЯ =================
    async function deleteLesson(lessonId) {
        if (!confirm("Ви впевнені, що хочете видалити цей урок?")) return;

        const { error } = await supabaseClient
            .from("lessons")
            .delete()
            .eq("id", lessonId);

        if (error) {
            alert("Помилка при видаленні: " + error.message);
        } else {
            // Оновлюємо вигляд після видалення
            loadAdminScheduleView();
            if (typeof loadSchedule === "function") loadSchedule();
        }
    }

    // ================= ПЕРЕГЛЯД РОЗКЛАДУ В АДМІНЦІ (ОНОВЛЕНО) =================
    const classViewSelect = document.getElementById("adminClassView");
    const adminScheduleView = document.getElementById("adminScheduleView");

    async function loadAdminScheduleView() {
        if (!classViewSelect || !adminScheduleView) return;

        const selectedClass = classViewSelect.value;
        adminScheduleView.innerHTML = "";

        if (!selectedClass) return;

        const { data, error } = await supabaseClient
            .from("lessons")
            .select("*")
            .eq("class_name", selectedClass)
            .order("day");

        if (error) {
            console.error(error);
            return;
        }

        if (data.length === 0) {
            adminScheduleView.innerHTML = "<p>Розклад порожній</p>";
            return;
        }
		
		// 1. Визначаємо правильний порядок днів
        const dayOrder = ["Понеділок", "Вівторок", "Середа", "Четвер", "П'ятниця"];

        // Групуємо уроки по днях
        const days = {};
        data.forEach(item => {
            if (!days[item.day]) days[item.day] = [];
            days[item.day].push(item);
        });
		
		// 3. Сортуємо дні згідно з нашим масивом dayOrder
        const sortedDays = Object.keys(days).sort((a, b) => {
            return dayOrder.indexOf(a) - dayOrder.indexOf(b);
        });

        // Виводимо картки
        sortedDays.forEach(day => {
        const dayDiv = document.createElement("div");
        dayDiv.className = "day";
        dayDiv.innerHTML = `<h2>${day}</h2>`;

        // Додатково: сортуємо уроки всередині дня за часом
        days[day].sort((a, b) => a.time.localeCompare(b.time));

        days[day].forEach(lesson => {
            const lessonDiv = document.createElement("div");
            lessonDiv.className = "lesson";
            lessonDiv.innerHTML = `
                <strong class="lesson-subject">${lesson.subject}</strong>

                <div class="lesson-view">
                    <span class="lesson-time">${lesson.time}</span>
               </div>

               <div class="lesson-edit" style="display:none;">
			        <input type="text" class="edit-subject" value="${lesson.subject}" placeholder="Предмет">
                    <input type="text" class="edit-time" value="${lesson.time}">
                    <input type="url" class="edit-url" value="${lesson.url || ''}" placeholder="Посилання">
                </div>

                <button class="edit-btn"> Редагувати</button>
                <button class="save-btn" style="display:none;"> Зберегти</button>
                <button class="delete-btn" > Видалити</button>
    `        ;

            const editBtn = lessonDiv.querySelector(".edit-btn");
            const saveBtn = lessonDiv.querySelector(".save-btn");
            const deleteBtn = lessonDiv.querySelector(".delete-btn");

            const viewBlock = lessonDiv.querySelector(".lesson-view");
            const editBlock = lessonDiv.querySelector(".lesson-edit");

            editBtn.onclick = () => {
                viewBlock.style.display = "none";
                editBlock.style.display = "block";
                editBtn.style.display = "none";
                saveBtn.style.display = "inline-block";
            };

            saveBtn.onclick = async () => {
				const newSubject = lessonDiv.querySelector(".edit-subject").value.trim();
                const newTime = lessonDiv.querySelector(".edit-time").value.trim();
                const newUrl = lessonDiv.querySelector(".edit-url").value.trim();

                const { error } = await supabaseClient
                    .from("lessons")
                    .update({ time: newTime, subject: newSubject, url: newUrl || null })
                    .eq("id", lesson.id);

        if (error) {
            alert("Помилка збереження");
            console.error(error);
            return;
        }

        loadAdminScheduleView(); // оновлюємо після збереження
    };

    deleteBtn.onclick = () => deleteLesson(lesson.id);

    dayDiv.appendChild(lessonDiv);
  });


        adminScheduleView.appendChild(dayDiv);
    });
  }

    if (classViewSelect) {
        classViewSelect.addEventListener("change", loadAdminScheduleView);
    }


    // ================= ДОДАВАННЯ УРОКУ =================
   // Шукаємо кнопку за її класом або додайте їй id="addBtn" в HTML
   const addBtn = document.querySelector(".save-btn"); 

   if (addBtn) {
    addBtn.addEventListener("click", async (e) => {
        // Оскільки ми в div, preventDefault не обов'язковий, але залишимо для безпеки
        e.preventDefault();

        if (sessionStorage.getItem("adminLogged") !== "true") return;

        const status = document.getElementById("status");
        if (status) status.textContent = "Збереження...";

        // Збираємо дані з полів
		
		const selectedClass = document.getElementById("adminClassView").value;

        if (!selectedClass) {
            status.textContent = "Оберіть клас перед додаванням уроку";
            return;
        }
		
        const newLesson = {
            class_name: selectedClass,
            day: document.getElementById('adminDay').value,
            subject: document.getElementById('adminSubject').value.trim(),
            time: document.getElementById('adminTime').value.trim(),
            url: document.getElementById('adminUrl').value.trim() || null
        };

        // Перевірка на порожні поля
        if (!newLesson.class_name || !newLesson.day || !newLesson.subject) {
            if (status) status.textContent = "Заповніть основні поля!";
            return;
        }

        const { error } = await supabaseClient.from('lessons').insert([newLesson]);

        if (error) {
            console.error(error);
            if (status) status.textContent = "Помилка: " + error.message;
            return;
        }

        if (status) status.textContent = "Успішно додано!";

        // ОЧИЩЕННЯ ПОЛІВ (оскільки це не форма, робимо вручну)
        document.getElementById('adminSubject').value = "";
        document.getElementById('adminTime').value = "";
        document.getElementById('adminUrl').value = "";

        // 🔥 МИТТЄВЕ ОНОВЛЕННЯ
        // Викликаємо функцію перегляду, щоб новий урок з'явився в картках
        loadAdminScheduleView(); 
        
        // Оновлюємо основний розклад учнів (якщо функція існує на сторінці)
        if (typeof loadSchedule === "function") {
            loadSchedule();
        }
    });
  }
	
	// ================= ВИДАЛЕННЯ УРОКУ =================
    async function deleteLesson(lessonId) {
    if (!confirm("Ви впевнені, що хочете видалити цей урок?")) return;

    const { error } = await supabaseClient
        .from("lessons")
        .delete()
        .eq("id", lessonId);

    if (error) {
        alert("Помилка при видаленні: " + error.message);
        console.error(error);
    } else {
        // Оновлюємо розклад на екрані після успішного видалення
        loadAdminScheduleView(); 
        // Також оновлюємо розклад учнів, якщо адмін на тій же сторінці
        if (typeof loadSchedule === "function") loadSchedule();
    }
  }


  

});





