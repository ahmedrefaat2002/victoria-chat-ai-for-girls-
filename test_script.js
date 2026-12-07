const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("script.js", "utf8");
const storageKey = "victoria-chat-history-v1";

class FakeElement {
    constructor() {
        this.children = [];
        this.listeners = {};
        this.classList = { add: (...names) => names.forEach(() => {}) };
        this.value = "";
        this.disabled = false;
        this.textContent = "";
        this.scrollHeight = 0;
    }

    addEventListener(event, callback) {
        this.listeners[event] = callback;
    }

    appendChild(child) {
        this.children.push(child);
    }

    replaceChildren() {
        this.children = [];
    }

    focus() {}
}

function createChat(storage) {
    const chat = new FakeElement();
    const welcome = new FakeElement();
    welcome.innerText = "Welcome to Victoria AI.";
    chat.querySelector = () => welcome;

    const elements = new Map([
        ["chat", chat],
        ["userInput", new FakeElement()],
        ["sendBtn", new FakeElement()],
        ["clearBtn", new FakeElement()],
        ["storageStatus", new FakeElement()],
    ]);

    const document = {
        getElementById: (id) => elements.get(id),
        createElement: () => new FakeElement(),
    };

    vm.runInNewContext(source, {
        document,
        localStorage: storage,
        URL,
        console,
        fetch: async () => ({
            ok: true,
            json: async () => ({ reply: "Heyyy! How are you doing?" }),
        }),
    });

    return {
        chat,
        userInput: elements.get("userInput"),
        sendBtn: elements.get("sendBtn"),
        clearBtn: elements.get("clearBtn"),
    };
}

async function main() {
    let savedValue = null;
    const storage = {
        getItem: () => savedValue,
        setItem: (_key, value) => { savedValue = value; },
        removeItem: () => { savedValue = null; },
    };

    const firstPage = createChat(storage);
    firstPage.userInput.value = "Hi";
    await firstPage.sendBtn.listeners.click();

    const savedMessages = JSON.parse(savedValue);
    assert.equal(savedMessages.length, 3);
    assert.equal(savedMessages[1].text, "Hi");
    assert.equal(savedMessages[2].text, "Heyyy! How are you doing?");

    const reloadedPage = createChat(storage);
    assert.equal(reloadedPage.chat.children.length, 3);
    assert.equal(reloadedPage.chat.children[1].textContent, "Hi");

    reloadedPage.clearBtn.listeners.click();
    assert.equal(savedValue, null);
    assert.equal(reloadedPage.chat.children.length, 1);
    console.log("Chat auto-save, restore, and clear checks passed.");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
