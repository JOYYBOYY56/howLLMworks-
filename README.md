# howLLMworks:)

**You type a sentence. The AI answers. What happens in between?**

This website shows you, step by step, with your own words.

### [Open the live site](https://howllmworks-vert.vercel.app)

![The start of the site](docs/home.png)

## What you can do

| Step | What it shows | Try this |
| --- | --- | --- |
| **1. Vocabulary** | The list of pieces an AI knows, each with its own number | Teach it a few sentences, or open the published lists of GPT, Claude, Llama and Grok |
| **2. Tokenizer** | How a sentence is cut into those pieces | Type a word it has never seen |
| **3. Vectors and attention** | Where each word sits, and which words it looks at | Drag the 3D graphs, press a word |
| **4. Next word** | How the AI picks what comes next | Move the temperature and let it write |

Not sure where to begin? Press **Show me how it works** and the site gives you a tour.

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
| Intro animation, music, scrolling | TypeScript, Canvas, Web Audio |
| Live background and cutting effects | GLSL shaders (WebGL) |
| Vocabulary, tokenizer and the small model | JavaScript |
| Page and design | HTML and CSS |
| Packing the vocabularies | Python |

A detail you might miss: the tune in the intro is played from the real GPT-5 token numbers of "tell me a story".

```
index.html     the page
src/           the code: animation, sound, shaders, small model, styles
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
- The narrator's voice is made with [Kokoro-82M](https://github.com/hexgrad/kokoro), an open AI voice (Apache 2.0).
- Smooth scrolling by [Lenis](https://github.com/darkroomengineering/lenis) (MIT).

## Contact

Found a problem or have an idea? codinghahahahaahhaa@gmail.com

Made by **Manav Swarnkar**
