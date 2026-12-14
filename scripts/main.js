import { SceneLootApp } from "./lootApp.js";
import { IngredientHandApp } from "./hand/ingredientHandApp.js";
import { IngredientCollector } from "./hand/ingredientCollector.js";
import { LootBannerHud } from "./hand/lootBanner.js";
import { LootEyeApp } from "./eye/lootEyeApp.js";
import { LootSourcesMenu } from "./settingsMenu.js";

// Конфигурация стандартных шаблонов
const DEFAULT_BLUEPRINTS = {
    "Chests": { name: "Деревянный Сундук", img: "modules/scene-loot-spawner/assets/containers/chest.png" },
    "Crates": { name: "Старый Ящик", img: "modules/scene-loot-spawner/assets/containers/crate.png" },
    "Furniture": { name: "Шкаф", img: "modules/scene-loot-spawner/assets/containers/wardrobe.png" },
    "Remains": { name: "Останки", img: "modules/scene-loot-spawner/assets/containers/remains.png" },
    "Barrels": { name: "Бочка", img: "modules/scene-loot-spawner/assets/containers/barrel.png" },
    "Cages": { name: "Клетка", img: "modules/scene-loot-spawner/assets/containers/cage.png" },
    "Treasures": { name: "Сокровищница", img: "modules/scene-loot-spawner/assets/containers/treasure.png" },
    "Misc": { name: "Разное", img: "modules/scene-loot-spawner/assets/containers/basket.png" }
};

// --- ОПРЕДЕЛЕНИЕ СЛОЯ ---
class LootSpawnerLayer extends InteractionLayer {
    static get layerOptions() {
        return foundry.utils.mergeObject(super.layerOptions, {
            name: "lootSpawner",
            zIndex: 0
        });
    }

    static prepareSceneControls() {
        const isGM = game.user.isGM;

        return {
            name: "lootSpawner",
            title: "Инструменты Лута",
            icon: "fas fa-boxes",
            visible: true,
            // ВАЖНО: Активный инструмент теперь 'select', а не кнопка вызова окна
            activeTool: "select", 
            tools: {
                // 0. Нейтральный инструмент (чтобы ничего не открывалось само)
                select: {
                    name: "select",
                    title: "Выбор",
                    icon: "fas fa-expand",
                    visible: true
                },
                // 1. Генератор (Только ГМ)
                openSpawnerWindow: {
                    name: "openSpawnerWindow",
                    title: "Генератор Лута",
                    icon: "fas fa-dice-d20",
                    button: true,
                    visible: isGM,
                    onClick: () => new SceneLootApp().render(true)
                },
                // 2. Рука Лута (Все)
                lootHand: {
                    name: "lootHand",
                    title: "Рука Лута",
                    icon: "fas fa-hand",
                    button: true,
                    visible: true,
                    onClick: () => new IngredientHandApp().render(true)
                },
                // 3. Глаз Лута (Только ГМ)
                lootEye: {
                    name: "lootEye",
                    title: "Глаз Лута",
                    icon: "fas fa-eye",
                    button: true,
                    visible: isGM,
                    onClick: () => new LootEyeApp().render(true)
                }
            }
        };
    }

    async _draw(options) { return this; }
    async _tearDown(options) { return this; }
}

// --- INIT: Регистрация ---
Hooks.once("init", () => {
    console.log("SLS | Init");

    // Регистрируем слой
    CONFIG.Canvas.layers.lootSpawner = {
        layerClass: LootSpawnerLayer,
        group: "interface"
    };

    // Настройки модуля
    game.settings.register("scene-loot-spawner", "containerFolder", {
        name: "Папка Контейнеров (Актеры)",
        scope: "world",
        config: true,
        type: String,
        default: "Loot Containers"
    });

    game.settings.register("scene-loot-spawner", "useWorldItems", {
        name: "Использовать предметы из Мира?",
        hint: "Создавать папки в Items и брать предметы оттуда.",
        scope: "world",
        config: true,
        type: Boolean,
        default: true
    });

    game.settings.registerMenu("scene-loot-spawner", "lootSourcesMenu", {
        name: "Библиотеки",
        label: "Выбрать библиотеки",
        hint: "Выберите компендиумы для сбора лута.",
        icon: "fas fa-book",
        type: LootSourcesMenu,
        restricted: true
    });

    game.settings.register("scene-loot-spawner", "lootSources", {
        name: "Компендиумы ингредиентов",
        hint: "ID через запятую (dnd5e.items, etc).",
        scope: "world",
        config: false,
        type: Array,
        default: ["dnd5e.items"]
    });

    game.settings.register("scene-loot-spawner", "includeWeaponArmorInHand", {
        name: "Включать оружие/броню в Руку Лута?",
        hint: "Если включено, они попадут в 'Прочее'.",
        scope: "world",
        config: true,
        type: Boolean,
        default: false
    });

    game.settings.register("scene-loot-spawner", "containerModule", {
        name: "Модуль для контейнеров",
        hint: "Выберите модуль, который будет обрабатывать контейнеры лута.",
        scope: "world",
        config: true,
        type: String,
        choices: {
            "none": "Без модуля (обычные токены)",
            "itempiles": "Item Piles",
            "thm": "Treasure Hoard Manager"
        },
        default: "thm"
    });

    game.settings.register("scene-loot-spawner", "bannerEnabled", {
        name: "Включить всплывающее окно добычи",
        hint: "Показывать стильную RPG-плашку при нахождении предмета в Руке Лута.",
        scope: "client",
        config: true,
        type: Boolean,
        default: true
    });

    game.settings.registerMenu("scene-loot-spawner", "bannerPositionConfig", {
        name: "Позиция окна добычи",
        label: "📍 Назначить положение подсказки",
        hint: "Интерактивный режим: перетащите призрак плашки в любое удобное место экрана.",
        icon: "fas fa-arrows-alt",
        type: class extends FormApplication {
            render() {
                LootBannerHud.startGhostCalibration();
                return this;
            }
        },
        restricted: false
    });

    game.settings.register("scene-loot-spawner", "bannerPosition", {
        name: "Стандартное расположение окна",
        hint: "Используется, если не заданы персональные координаты перетаскиванием.",
        scope: "client",
        config: true,
        type: String,
        choices: {
            "top-left": "Сверху слева (с отступом от панели инструментов)",
            "top-right": "Сверху справа (с отступом от сайдбара)",
            "bottom-center": "Снизу по центру (над хотбаром)",
            "bottom-right": "Снизу справа",
            "top-center": "Сверху по центру"
        },
        default: "top-left"
    });

    game.settings.register("scene-loot-spawner", "bannerCustomCoords", {
        name: "Пользовательские координаты окна добычи",
        scope: "client",
        config: false,
        type: Object,
        default: null
    });

    game.settings.register("scene-loot-spawner", "bannerVisibility", {
        name: "Видимость окна добычи",
        hint: "Выберите, кто увидит всплывающую карточку при нахождении предмета.",
        scope: "world",
        config: true,
        type: String,
        choices: {
            "0": "Только нашедший игрок",
            "1": "Игрок и Мастер (ДМ)",
            "2": "Все игроки за столом"
        },
        default: "1"
    });
});

// --- SOCKETLIB: Инициализация сокетов ---
let slsSocket = null;
function setupSocketlib() {
    try {
        const sl = typeof socketlib !== "undefined" ? socketlib : window.socketlib;
        if (!sl || slsSocket) return;

        slsSocket = sl.registerModule("scene-loot-spawner");
        if (!slsSocket) {
            console.warn("SLS | Socketlib: регистрация отложена (для сокетов может потребоваться перезапуск мира)");
            return;
        }

        slsSocket.register("showLootBanner", (data) => LootBannerHud.show(data));
        slsSocket.register("forceStopHand", (targetUserId) => {
            if (game.user.id === targetUserId) {
                const collector = game.modules.get("scene-loot-spawner")?.api?.collector;
                if (collector) {
                    collector.stop();
                    ui.notifications.warn("ГМ остановил ваш сбор.");
                }
            }
        });

        const moduleData = game.modules.get("scene-loot-spawner");
        if (moduleData) {
            moduleData.api = moduleData.api || {};
            moduleData.api.socket = slsSocket;
        }
        console.log("SLS | Socketlib успешно зарегистрирован");
    } catch (err) {
        console.warn("SLS | Ошибка при регистрации socketlib:", err);
    }
}

Hooks.once("socketlib.ready", () => {
    setupSocketlib();
});

// --- READY: Инициализация логики ---
Hooks.once("ready", async () => {
    // 1. Сначала гарантированно создаем API и личный коллектор
    const moduleData = game.modules.get("scene-loot-spawner");
    if (moduleData) {
        moduleData.api = moduleData.api || {};
        moduleData.api.collector = new IngredientCollector();
        moduleData.api.LootBannerHud = LootBannerHud;
        console.log("SLS HAND | Личный коллектор создан");
    }

    // 2. Инициализируем сокеты
    setupSocketlib();

    if (game.socket) {
        game.socket.on("module.scene-loot-spawner", (payload) => {
            LootBannerHud.handleSocket(payload);
        });
    }

    // 3. Гарантированный Core-транспорт сообщений добычи (работает без перезапуска мира)
    Hooks.on("createChatMessage", (message, options, userId) => {
        if (userId === game.user.id) return; // Себе уже показали

        const flag = message.flags?.["scene-loot-spawner"];
        if (flag?.action === "lootBanner" && flag.data) {
            const vis = flag.visibility ?? 1;
            if (vis === 1 && !game.user.isGM) return;

            LootBannerHud.show(flag.data);

            if (game.user.isGM) {
                message.delete().catch(() => {});
            }
        }
    });

    const chatRenderHook = (game.release?.generation ?? 0) >= 13 ? "renderChatMessageHTML" : "renderChatMessage";
    Hooks.on(chatRenderHook, (message, html) => {
        if (message.flags?.["scene-loot-spawner"]?.action === "lootBanner") {
            const el = html instanceof HTMLElement ? html : html[0];
            if (el) el.style.display = "none";
        }
    });

    // 3. Папки для ГМ
    if (game.user.isGM) {
        await _createDefaultActorFolders();
        if (game.settings.get("scene-loot-spawner", "useWorldItems")) {
            await _createDefaultItemFolders();
        }
    }
});

/** Создание папок АКТЕРОВ */
async function _createDefaultActorFolders() {
    const rootName = game.settings.get("scene-loot-spawner", "containerFolder");
    let rootFolder = game.folders.find(f => f.name === rootName && f.type === "Actor");
    
    if (!rootFolder) {
        rootFolder = await Folder.create({ name: rootName, type: "Actor", folder: null });
        ui.notifications.info(`SLS: База контейнеров создана.`);
    }

    for (const [subName, blueprint] of Object.entries(DEFAULT_BLUEPRINTS)) {
        let subFolder = game.folders.find(f => f.name === subName && f.type === "Actor" && f.folder?.id === rootFolder.id);
        
        if (!subFolder) {
            subFolder = await Folder.create({ name: subName, type: "Actor", folder: rootFolder.id });
        }

        if (subFolder.contents.length === 0) {
            await Actor.create({
                name: blueprint.name,
                type: "npc",
                img: blueprint.img,
                folder: subFolder.id,
                prototypeToken: { 
                    actorLink: false, 
                    disposition: 0, 
                    name: blueprint.name,
                    texture: {
                        src: blueprint.img
                    }
                }
            });
        }
    }
}

/** Создание папок ПРЕДМЕТОВ */
async function _createDefaultItemFolders() {
    const rootName = "Loot Source (SLS)";
    let rootFolder = game.folders.find(f => f.name === rootName && f.type === "Item");
    
    if (!rootFolder) {
        rootFolder = await Folder.create({ name: rootName, type: "Item" });
    }

    const tiers = ["Tier 0 (0-1)", "Tier 1 (1-4)", "Tier 2 (5-10)", "Tier 3 (11-16)", "Tier 4 (17-19)", "Tier 5 (20 - Эпик)"];
    const categories = ["Weapons", "Armor", "Consumables", "Loot"];

    for (const tierName of tiers) {
        let tierFolder = game.folders.find(f => f.name === tierName && f.type === "Item" && f.folder?.id === rootFolder.id);
        if (!tierFolder) {
            tierFolder = await Folder.create({ name: tierName, type: "Item", folder: rootFolder.id });
        }

        for (const catName of categories) {
            let catFolder = game.folders.find(f => f.name === catName && f.type === "Item" && f.folder?.id === tierFolder.id);
            if (!catFolder) {
                await Folder.create({ name: catName, type: "Item", folder: tierFolder.id });
            }
        }
    }
}