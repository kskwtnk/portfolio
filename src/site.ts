/** Text and URLs shared by every page. */
export const site = {
  copyright: "© 2023 綿貫佳祐",
  description: "綿貫佳祐のポートフォリオ",
  links: [
    { label: "X (Twitter)", url: "https://twitter.com/kskwtnk" },
    { label: "Instagram", url: "https://www.instagram.com/kskwtnk" },
    { label: "GitHub", url: "https://github.com/kskwtnk" },
    { label: "Qiita", url: "https://qiita.com/kskwtnk" },
  ],
  name: "綿貫佳祐",
};

/**
 * Every top-level page, in navigation order.
 * `id` is the file name in src/content/pages.
 */
export const navigation = [
  { id: "index", label: "トップ", path: "/" },
  { id: "thoughts", label: "思考", path: "/thoughts/" },
  { id: "principles", label: "判断の軸", path: "/principles/" },
  { id: "career", label: "経歴", path: "/career/" },
  { id: "works", label: "作ったもの", path: "/works/" },
  { id: "about", label: "私について", path: "/about/" },
  { id: "colophon", label: "このサイトについて", path: "/colophon/" },
];

/** Labels used around the content. */
export const labels = {
  navigation: "サイト内のページ",
  published: "公開日",
  updated: "更新日",
};
