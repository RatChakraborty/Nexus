import next from "eslint-config-next";

const config = [
  ...next,
  { ignores: [".next/**", "playwright-report/**", "test-results/**", "next-env.d.ts", "public/arcade/**", "public/ort/**", "public/piper/**"] },
];

export default config;
