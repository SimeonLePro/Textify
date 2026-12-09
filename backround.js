
chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
        id: "textify",
        title: "✨ Textify",
        contexts: ["selection"]
    });

    const actions = [
        ["summarize", "Résumer"],
        ["shorten", "Raccourcir"],
        ["bullets", "Bullet Points"],
        ["simplify", "Simplifier"],
        ["quiz", "Générer un quiz"],
        ["mindmap", "Mind Map"]
    ];

    actions.forEach(([id, title]) => {
        chrome.contextMenus.create({
            id: `textify-${id}`,
            parentId: "textify",
            title,
            contexts: ["selection"]
        });
    });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (!info.menuItemId.startsWith("textify-")) return;

    chrome.tabs.sendMessage(tab.id, {
        type: "TEXTIFY_ACTION",
        action: info.menuItemId.replace("textify-", ""),
        text: info.selectionText
    });
});
