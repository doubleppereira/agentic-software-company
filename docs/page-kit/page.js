"use strict";
{
  const main = document.querySelector("main");
  const sections = [...document.querySelectorAll("main h2[id]")];

  const contentsLink = (section) => {
    const link = document.createElement("a");
    link.href = `#${section.id}`;
    link.textContent = section.textContent;
    return link;
  };

  const addContents = () => {
    const links = new Map(sections.map((section) => [section.id, contentsLink(section)]));
    const list = document.createElement("ol");
    links.forEach((link) => {
      const item = document.createElement("li");
      item.append(link);
      list.append(item);
    });
    const contents = document.createElement("nav");
    contents.className = "contents";
    contents.setAttribute("aria-label", "Contents");
    contents.append(list);
    main?.prepend(contents);

    const mark = (id) => {
      links.forEach((link) => link.removeAttribute("aria-current"));
      links.get(id)?.setAttribute("aria-current", "true");
    };
    const watcher = new IntersectionObserver(
      (entries) => entries.filter(({ isIntersecting }) => isIntersecting).forEach(({ target }) => mark(target.id)),
      { rootMargin: "0px 0px -65% 0px" },
    );
    sections.forEach((section) => watcher.observe(section));
  };

  const copy = async (code) => {
    try {
      await navigator.clipboard.writeText(code.textContent ?? "");
      return "Copied";
    } catch {
      getSelection()?.selectAllChildren(code);
      return "Selected";
    }
  };

  const addCopyButton = (code) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "copy";
    button.textContent = "Copy";
    button.addEventListener("click", async () => {
      button.textContent = await copy(code);
    });
    code.parentElement?.append(button);
  };

  const labelCells = (table) => {
    const names = [...table.querySelectorAll("thead th")].map(({ textContent }) => textContent?.trim() ?? "");
    [...table.querySelectorAll("tbody tr")].forEach((row) =>
      [...row.children].forEach((cell, index) => {
        if (names[index]) cell.setAttribute("data-label", names[index]);
      }),
    );
  };

  if (sections.length > 2) addContents();
  document.querySelectorAll("pre > code").forEach(addCopyButton);
  document.querySelectorAll("table").forEach(labelCells);
}
