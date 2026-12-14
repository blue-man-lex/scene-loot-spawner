/**
 * RPG Loot Banner HUD (Toast Notification)
 * Отображение находок из "Руки Лута" в виде стильного RPG-уведомления
 */
export class LootBannerHud {
    /**
     * Применение координат к контейнеру (кастомные или пресет)
     */
    static applyContainerPosition(container) {
        if (!container) container = document.getElementById("sls-loot-banner-container");
        if (!container) return;

        let customCoords = null;
        try {
            customCoords = game.settings.get("scene-loot-spawner", "bannerCustomCoords");
        } catch (e) {
            customCoords = null;
        }

        if (customCoords && typeof customCoords.top === "number" && typeof customCoords.left === "number") {
            container.className = "sls-banner-pos-custom";
            container.style.top = `${customCoords.top}px`;
            container.style.left = `${customCoords.left}px`;
            container.style.right = "auto";
            container.style.bottom = "auto";
            container.style.transform = "none";
            container.style.alignItems = "flex-start";
        } else {
            container.style.top = "";
            container.style.left = "";
            container.style.right = "";
            container.style.bottom = "";
            container.style.transform = "";
            container.style.alignItems = "";
            const position = game.settings.get("scene-loot-spawner", "bannerPosition") || "top-left";
            container.className = `sls-banner-pos-${position}`;
        }
    }

    /**
     * Получение или создание изолированного контейнера в DOM
     */
    static getContainer() {
        let container = document.getElementById("sls-loot-banner-container");
        if (!container) {
            container = document.createElement("div");
            container.id = "sls-loot-banner-container";
            document.body.appendChild(container);
        }

        this.applyContainerPosition(container);
        return container;
    }

    static _recentShown = new Set();

    /**
     * Локальное отображение плашки
     */
    static show(data) {
        try {
            if (game.settings.get("scene-loot-spawner", "bannerEnabled") === false) return;
        } catch (e) {
            // Если настройка еще не зарегистрирована, разрешаем
        }

        if (!data || !data.name) return;

        // Дедупликация (защита от двойного показа при одновременной доставке сокета и чата)
        const dedupeKey = `${data.actorName || ""}_${data.name}_${data.qty || 1}_${data.biome || ""}`;
        if (this._recentShown.has(dedupeKey)) return;
        this._recentShown.add(dedupeKey);
        setTimeout(() => this._recentShown.delete(dedupeKey), 2000);

        const container = this.getContainer();
        const {
            name = "Неизвестный предмет",
            img = "icons/svg/item-bag.svg",
            rarity = "common",
            qty = 1,
            actorName = game.user.character?.name || game.user.name,
            biome = "forest"
        } = data;

        const rarityMap = {
            common: "Обычный",
            uncommon: "Необычный",
            rare: "Редкий",
            veryRare: "Очень редкий",
            legendary: "Легендарный",
            artifact: "Артефакт"
        };
        const rarityLabel = rarityMap[rarity] || "Обычный";

        const biomeMap = {
            forest: "Лес",
            mountain: "Горы",
            swamp: "Болото",
            desert: "Пустыня",
            tundra: "Тундра",
            ocean: "Океан"
        };
        const biomeLabel = biomeMap[biome] || biome;
        const biomeImg = `modules/scene-loot-spawner/assets/biomes/${biome}.png`;

        const card = document.createElement("div");
        card.className = `sls-loot-card rarity-${rarity}`;
        card.innerHTML = `
            <div class="sls-card-img-wrap">
                <img class="sls-card-img" src="${img}" alt="${name}">
                <div class="sls-card-glow"></div>
            </div>
            <div class="sls-card-body">
                <div class="sls-card-header">
                    <span class="sls-card-title">${name}</span>
                    ${qty > 1 ? `<span class="sls-card-qty">×${qty}</span>` : ""}
                </div>
                <div class="sls-card-meta">
                    <span class="sls-card-actor" title="${actorName}"><i class="fas fa-user"></i> ${actorName}</span>
                    <span class="sls-card-biome" title="Биом: ${biomeLabel}"><img class="sls-biome-mini" src="${biomeImg}"> ${biomeLabel}</span>
                </div>
                <div class="sls-card-rarity-badge">${rarityLabel}</div>
            </div>
            <button type="button" class="sls-card-close" title="Закрыть"><i class="fas fa-times"></i></button>
        `;

        let autoCloseTimer = null;
        const dismissCard = () => {
            if (autoCloseTimer) { clearTimeout(autoCloseTimer); autoCloseTimer = null; }
            if (card.classList.contains("fade-out")) return;
            card.classList.add("fade-out");
            setTimeout(() => card.remove(), 250);
        };

        // Кнопка закрытия
        const closeBtn = card.querySelector(".sls-card-close");
        if (closeBtn) {
            closeBtn.addEventListener("click", dismissCard);
        }

        // Добавляем в контейнер
        container.appendChild(card);

        // Лимит плашек (максимум 3 на экране одновременно)
        const activeCards = container.querySelectorAll(".sls-loot-card:not(.fade-out)");
        if (activeCards.length > 3) {
            activeCards[0].classList.add("fade-out");
            setTimeout(() => activeCards[0].remove(), 250);
        }

        // Плавная анимация появления
        requestAnimationFrame(() => card.classList.add("show"));

        // Авто-закрытие через 4.5 секунды
        autoCloseTimer = setTimeout(() => {
            autoCloseTimer = null;
            if (card.parentElement) dismissCard();
        }, 4500);
    }

    /**
     * Отправка в сеть с учетом настроек видимости (Двухканальный мост)
     */
    static broadcast(data) {
        try {
            if (game.settings.get("scene-loot-spawner", "bannerEnabled") === false) return;
        } catch (e) {
            // Разрешаем показ при ошибке чтения
        }

        let visibility = 1;
        try {
            const rawVal = game.settings.get("scene-loot-spawner", "bannerVisibility");
            visibility = parseInt(String(rawVal ?? "1").replace(/\D/g, ""), 10);
            if (isNaN(visibility)) visibility = 1;
        } catch (e) {
            visibility = 1;
        }

        // 1. Показываем нашедшему игроку локально
        this.show(data);

        // 2. Если только себе (0) — в сеть не шлем
        if (visibility === 0) return;

        // 3. Канал 1: Socketlib (executeAsGM - проверенный стандарт как в SUtils)
        let socketSent = false;
        try {
            const moduleData = game.modules.get("scene-loot-spawner");
            const socket = moduleData?.api?.socket || (typeof socketlib !== "undefined" ? socketlib.modules?.get("scene-loot-spawner") : null);

            if (socket) {
                if (visibility === 1) {
                    if (!game.user.isGM) {
                        if (typeof socket.executeAsGM === "function") {
                            socket.executeAsGM("showLootBanner", data);
                            socketSent = true;
                        } else if (typeof socket.executeForOtherGMs === "function") {
                            socket.executeForOtherGMs("showLootBanner", data);
                            socketSent = true;
                        }
                    }
                } else if (visibility === 2) {
                    if (typeof socket.executeForOthers === "function") {
                        socket.executeForOthers("showLootBanner", data);
                        socketSent = true;
                    }
                }
            }
        } catch (e) {
            socketSent = false;
        }

        // 4. Канал 2: Нативный Core ChatMessage (работает ВСЕГДА и мгновенно, даже без перезапуска мира)
        try {
            const gmUsers = game.users.filter(u => u.isGM);
            const gmIds = gmUsers.map(u => u.id);

            if (visibility === 1 && !game.user.isGM && gmIds.length > 0) {
                ChatMessage.create({
                    user: game.user.id,
                    whisper: gmIds,
                    flags: {
                        "scene-loot-spawner": {
                            action: "lootBanner",
                            data: data,
                            visibility: 1
                        }
                    },
                    content: `<span class="sls-silent-sync" style="display:none;"></span>`
                });
            } else if (visibility === 2) {
                ChatMessage.create({
                    user: game.user.id,
                    flags: {
                        "scene-loot-spawner": {
                            action: "lootBanner",
                            data: data,
                            visibility: 2
                        }
                    },
                    content: `<span class="sls-silent-sync" style="display:none;"></span>`
                });
            }
        } catch (err) {
            // Ошибки чата не ломают игру
        }

        // 5. Канал 3: Резервный нативный game.socket
        if (game.socket) {
            try {
                game.socket.emit("module.scene-loot-spawner", {
                    action: "lootBanner",
                    data: data,
                    senderId: game.user.id,
                    visibility: visibility
                });
            } catch (err) {}
        }
    }

    /**
     * Обработка входящего сокет-сообщения (для нативного сокета)
     */
    static handleSocket(payload) {
        if (!payload || payload.action !== "lootBanner") return;
        if (payload.senderId === game.user.id) return; // Себе уже показали

        const visibility = parseInt(String(payload.visibility ?? "1").replace(/\D/g, ""), 10) || 1;

        // Если режим 1 (Игрок и ДМ), а текущий клиент не ГМ — скрываем
        if (visibility === 1 && !game.user.isGM) {
            return;
        }

        // Отображаем
        this.show(payload.data);
    }

    /**
     * Интерактивный режим "Призрак": перетаскивание плашки по экрану и фиксация координат
     */
    static startGhostCalibration() {
        // Снимаем старые слушатели и удаляем старый призрак, если был
        if (typeof LootBannerHud._cleanupGhost === "function") {
            LootBannerHud._cleanupGhost();
        }
        const oldGhost = document.getElementById("sls-banner-ghost");
        if (oldGhost) oldGhost.remove();

        const ghost = document.createElement("div");
        ghost.id = "sls-banner-ghost";
        ghost.className = "sls-loot-card rarity-legendary sls-ghost-mode";

        // Получаем текущие координаты или дефолтные
        let customCoords = null;
        try {
            customCoords = game.settings.get("scene-loot-spawner", "bannerCustomCoords");
        } catch (e) {
            customCoords = null;
        }

        const startTop = customCoords?.top ?? 30;
        const startLeft = customCoords?.left ?? 80;

        ghost.style.top = `${startTop}px`;
        ghost.style.left = `${startLeft}px`;

        ghost.innerHTML = `
            <div class="sls-ghost-drag-handle" title="Зажмите и перетаскивайте по экрану">
                <i class="fas fa-arrows-alt"></i>
            </div>
            <div class="sls-card-img-wrap">
                <img class="sls-card-img" src="modules/scene-loot-spawner/assets/containers/chest.png" alt="Призрак">
                <div class="sls-card-glow"></div>
            </div>
            <div class="sls-card-body">
                <div class="sls-card-header">
                    <span class="sls-card-title">Положение окна добычи</span>
                    <span class="sls-card-qty">✥</span>
                </div>
                <div class="sls-card-meta">
                    <span class="sls-card-actor"><i class="fas fa-hand-pointer"></i> Зажмите и перетащите</span>
                </div>
                <div class="sls-ghost-actions">
                    <button type="button" class="sls-ghost-btn save" title="Сохранить текущие координаты"><i class="fas fa-check"></i> Сохранить</button>
                    <button type="button" class="sls-ghost-btn reset" title="Сбросить к исходному положению"><i class="fas fa-undo"></i> Сброс</button>
                    <button type="button" class="sls-ghost-btn cancel" title="Закрыть без сохранения"><i class="fas fa-times"></i></button>
                </div>
            </div>
        `;

        document.body.appendChild(ghost);

        // Drag & Drop
        let isDragging = false;
        let dragStartX, dragStartY, elemStartLeft, elemStartTop;

        const onMouseDown = (e) => {
            // Клик по кнопкам внутри не начинает перетаскивание
            if (e.target.closest("button")) return;

            isDragging = true;
            dragStartX = e.clientX;
            dragStartY = e.clientY;

            const rect = ghost.getBoundingClientRect();
            elemStartLeft = rect.left;
            elemStartTop = rect.top;

            ghost.classList.add("is-dragging");
            document.addEventListener("mousemove", onMouseMove);
            document.addEventListener("mouseup", onMouseUp);
            e.preventDefault();
        };

        const onMouseMove = (e) => {
            if (!isDragging) return;
            const deltaX = e.clientX - dragStartX;
            const deltaY = e.clientY - dragStartY;

            const newLeft = Math.max(10, Math.min(window.innerWidth - ghost.offsetWidth - 10, elemStartLeft + deltaX));
            const newTop = Math.max(10, Math.min(window.innerHeight - ghost.offsetHeight - 10, elemStartTop + deltaY));

            ghost.style.left = `${newLeft}px`;
            ghost.style.top = `${newTop}px`;
            ghost.style.right = "auto";
            ghost.style.bottom = "auto";
            ghost.style.transform = "none";
        };

        const onMouseUp = () => {
            if (!isDragging) return;
            isDragging = false;
            ghost.classList.remove("is-dragging");
            document.removeEventListener("mousemove", onMouseMove);
            document.removeEventListener("mouseup", onMouseUp);
        };

        const cleanupListeners = () => {
            isDragging = false;
            document.removeEventListener("mousemove", onMouseMove);
            document.removeEventListener("mouseup", onMouseUp);
            if (LootBannerHud._cleanupGhost === cleanupListeners) {
                LootBannerHud._cleanupGhost = null;
            }
        };
        LootBannerHud._cleanupGhost = cleanupListeners;

        ghost.addEventListener("mousedown", onMouseDown);

        // Кнопка: Сохранить
        ghost.querySelector(".sls-ghost-btn.save").addEventListener("click", async () => {
            cleanupListeners();
            const rect = ghost.getBoundingClientRect();
            await game.settings.set("scene-loot-spawner", "bannerCustomCoords", {
                top: Math.round(rect.top),
                left: Math.round(rect.left)
            });
            ghost.classList.add("fade-out");
            setTimeout(() => ghost.remove(), 250);
            ui.notifications.info("SLS | Новое положение плашки добычи сохранено!");
            LootBannerHud.applyContainerPosition();
        });

        // Кнопка: Сброс
        ghost.querySelector(".sls-ghost-btn.reset").addEventListener("click", async () => {
            cleanupListeners();
            await game.settings.set("scene-loot-spawner", "bannerCustomCoords", null);
            ghost.classList.add("fade-out");
            setTimeout(() => ghost.remove(), 250);
            ui.notifications.info("SLS | Положение плашки сброшено к стандартному.");
            LootBannerHud.applyContainerPosition();
        });

        // Кнопка: Закрыть
        ghost.querySelector(".sls-ghost-btn.cancel").addEventListener("click", () => {
            cleanupListeners();
            ghost.classList.add("fade-out");
            setTimeout(() => ghost.remove(), 250);
        });
    }
}
