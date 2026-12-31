# howLLMworks:)

**You type a sentence. The AI answers. What happens in between?**

This website shows you, step by step, with your own words. Type a sentence on the first screen and see the real numbers GPT-5 turns it into.

<a href="https://howllmworks-vert.vercel.app"><img src="docs/button-live.svg" height="44" alt="Open the live site"></a>&nbsp;&nbsp;<a href="#work-with-me"><img src="docs/button-work.svg" height="44" alt="Work with me"></a>&nbsp;&nbsp;<a href="#help-or-ideas"><img src="docs/button-bug.svg" height="44" alt="Report a bug"></a>

![The start of the site](docs/home.png)

## What you can do

![A sentence cut into pieces, each with its GPT-5 number](docs/numbers.png)

| Step | What it shows | Try this |
| --- | --- | --- |
| **1. Vocabulary** | The list of pieces an AI knows, each with its own number | Teach it a few sentences, or open the published lists of GPT, Claude, Llama and Grok |
| **2. Tokenizer** | How a sentence is cut into those pieces | Type a word it has never seen |
| **3. Vectors and attention** | Where each word sits, and which words it looks at | Drag the 3D graphs, press a word |
| **4. Next word** | How the AI picks what comes next | Move the temperature and let it write |

Not sure where to begin? Scroll down a little and press **Show me how it works** for a guided tour.

![Words as points in space](docs/graphs.png)

## What is real, and what is small

- The vocabularies are the real published ones, and the tokenizer follows their real rules.
- Newer Claude vocabularies are private, so the Claude list is an older one that Anthropic published.
- The vectors, attention and next word come from a tiny model that learns only from what you type. It works on the same ideas as a big AI, at a size you can follow.

## Privacy

Everything runs in your browser. Nothing you type is sent anywhere. There are no accounts, no cookies and no API keys.

## How it is made

| Part | Made with |
| --- | --- |
| Opening, titles, sounds, scrolling | TypeScript, Canvas, Web Audio |
| Live background | GLSL shaders (WebGL) |
| Vocabulary, tokenizer and the small model | JavaScript |
| Page and design | HTML and CSS |
| Packing the vocabularies | Python |

The numbers in the opening are the real GPT-5 token numbers of "tell me a story".

```
index.html     the page
src/           the code: titles, sound, shaders, small model, styles
vocab/         the real vocabularies, packed small
tools/         the Python script that packs them
assets/        the built files the page loads
```

## Run it yourself

Download the project and open `index.html`. Nothing to install.

To change the code:

```bash
npm install
npm run build
```

## Credits

- Keyboard sounds from [Mechvibes](https://mechvibes.com) by Hai Nguyen, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), cut into single keys.
- Smooth scrolling by [Lenis](https://github.com/darkroomengineering/lenis) (MIT).

## Help or ideas

Found a problem or have an idea? Write to **[codinghahahahaahhaa@gmail.com](mailto:codinghahahahaahhaa@gmail.com?subject=howLLMworks)**.

## Work with me

I'm Manav, a Computer Science and AI student. I build websites and Mac apps. This site is one of them.

Want a website or an app of your own, or need help with one? This is how it goes:

1. **You tell me your idea.** What it should do, who it is for, and any site or app you like the feel of.
2. **We agree on the plan.** What I will make, the price and the date, before any work starts.
3. **I build it and show you.** You try it and tell me what to change.
4. **It goes live when you say yes.**

Write to **[manav.swarnkar.27@gmail.com](mailto:manav.swarnkar.27@gmail.com?subject=Work%20with%20me)**. A few lines about your idea are enough to start.

---

<div align="center">

Made by **[Manav Swarnkar](https://github.com/JOYYBOYY56)**

</div>
