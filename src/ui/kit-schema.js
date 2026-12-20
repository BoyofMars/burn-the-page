// "Burn Kit": the OpenUI component library the model builds screens from.
//
// Each component that touches the page takes a `ref` (an id from the page
// dump, e.g. "e12"). The renderer looks the ref up through the bridge, so the
// model only decides *what* matters and *how to say it* — the kit already
// knows how to mirror a select, a radio group or a checkbox, and keeps it in
// sync with the real element.
//
// This file has no JSX so tests can build the library in Node with stub
// renderers: buildKit({ Screen: () => null, ... }).
import { action, createLibrary, defineAction, defineComponent } from "@openuidev/react-lang";
import { z } from "zod/v4";

const ref = (what) => z.string().describe(`Ref of the ${what} from the page dump, e.g. "e12"`);

export const PressAction = defineAction({
  name: "Press",
  description: "Click the real page element with this ref (a button or link from CONTROLS).",
  params: z.object({ ref: ref("button or link") }),
});

export const RevealAction = defineAction({
  name: "Reveal",
  description: "Scroll the original page to this element and highlight it, for things that cannot be rebuilt.",
  params: z.object({ ref: ref("element") }),
});

export const COMPONENT_NAMES = [
  "Screen", "Progress", "Facts", "Fact", "Section", "Field", "Button",
  "Trap", "Links", "Link", "Note", "Secure", "Suggest",
];

export function buildKit(R) {
  const Fact = defineComponent({
    name: "Fact",
    description:
      "One key piece of information. source is a TEXT ref (t#) whose live text is shown and kept up to date (prices, totals, dates), or a short literal value when no ref fits.",
    props: z.object({
      label: z.string().describe("Short label, e.g. \"Total\""),
      source: z.string().describe("Text ref like \"t3\" (preferred) or a literal value"),
      emphasis: z.boolean().optional().describe("true for the single most important number, like the total"),
    }),
    component: R.Fact,
  });

  const Facts = defineComponent({
    name: "Facts",
    description: "A row of 1–4 key facts the person must see (price, date, reference number).",
    props: z.object({ items: z.array(Fact.ref) }),
    component: R.Facts,
  });

  const Field = defineComponent({
    name: "Field",
    description:
      "Mirrors one real form control (text input, select, textarea, checkbox, radio group, file). The kit renders the right control and keeps it in two-way sync with the page.",
    props: z.object({
      ref: ref("control"),
      label: z.string().describe("Plain-language label, rewritten to be clear"),
      hint: z.string().optional().describe("Short help: format, why it is needed, what to pick"),
    }),
    component: R.Field,
  });

  const Button = defineComponent({
    name: "Button",
    description:
      "A button wired to the page. Use @Press(ref) to click a real button/link, @ToAssistant(\"…\") to rebuild for a new goal, @OpenUrl(\"…\") to open a link.",
    props: z.object({
      label: z.string().describe("What happens when pressed, e.g. \"Continue to payment\""),
      action: action(),
      variant: z.enum(["primary", "secondary", "quiet"]).optional(),
    }),
    component: R.Button,
  });

  const Trap = defineComponent({
    name: "Trap",
    description:
      "Calls out a dark pattern on the page. With a checkbox ref (pre-ticked paid add-on) the person can untick it right here.",
    props: z.object({
      kind: z.enum(["prechecked", "urgency", "hidden-fee", "confirmshaming", "upsell", "other"]),
      message: z.string().describe("One sentence, plain and calm: what it is and what it costs"),
      ref: z.string().optional().describe("Checkbox ref for pre-ticked add-ons"),
    }),
    component: R.Trap,
  });

  const Link = defineComponent({
    name: "Link",
    description: "One destination on the page, wired to the real link.",
    props: z.object({
      ref: ref("link or button"),
      label: z.string(),
      description: z.string().optional().describe("Why this is the right place to go"),
    }),
    component: R.Link,
  });

  const Links = defineComponent({
    name: "Links",
    description: "The few destinations that matter (best first). Use for portals and home pages full of navigation.",
    props: z.object({ items: z.array(Link.ref) }),
    component: R.Links,
  });

  const Note = defineComponent({
    name: "Note",
    description: "A short plain-language note: what to have ready, an error the page showed, a requirement.",
    props: z.object({
      text: z.string(),
      tone: z.enum(["info", "warning", "success", "muted"]).optional(),
    }),
    component: R.Note,
  });

  const Secure = defineComponent({
    name: "Secure",
    description:
      "A field inside a secure frame (f# refs, e.g. card number from a payment provider) that cannot be mirrored; offers to jump to it on the real page.",
    props: z.object({ ref: ref("frame"), label: z.string() }),
    component: R.Secure,
  });

  const Section = defineComponent({
    name: "Section",
    description: "A titled group of related items. optional=true collapses it behind a toggle (use for optional fields).",
    props: z.object({
      title: z.string(),
      children: z.array(z.union([Field.ref, Button.ref, Trap.ref, Note.ref, Links.ref, Secure.ref, Facts.ref])),
      optional: z.boolean().optional(),
    }),
    component: R.Section,
  });

  const Progress = defineComponent({
    name: "Progress",
    description: "Where the person is in a multi-step flow.",
    props: z.object({
      current: z.number(),
      total: z.number(),
      label: z.string().optional().describe("Name of the current step"),
    }),
    component: R.Progress,
  });

  const Suggest = defineComponent({
    name: "Suggest",
    description: "2–4 short follow-up goals the person might have on this page; pressing one rebuilds the screen for it.",
    props: z.object({ prompts: z.array(z.string()) }),
    component: R.Suggest,
  });

  const Screen = defineComponent({
    name: "Screen",
    description: "The rebuilt page. Always the root.",
    props: z.object({
      title: z.string().describe("The task in a few words, e.g. \"Finish your booking\""),
      summary: z.string().describe("One calm sentence: what is left to do"),
      children: z.array(
        z.union([Progress.ref, Facts.ref, Section.ref, Trap.ref, Note.ref, Links.ref, Button.ref, Field.ref, Secure.ref, Suggest.ref]),
      ),
    }),
    component: R.Screen,
  });

  return createLibrary({
    components: [Screen, Progress, Facts, Fact, Section, Field, Button, Trap, Links, Link, Note, Secure, Suggest],
    actions: [PressAction, RevealAction],
    root: "Screen",
    componentGroups: [
      { name: "Layout", components: ["Screen", "Section", "Progress"] },
      { name: "Wired to the page", components: ["Field", "Button", "Link", "Links", "Secure"], notes: ["Every ref must come from the page dump."] },
      { name: "Information", components: ["Facts", "Fact", "Note", "Trap", "Suggest"] },
    ],
  });
}
