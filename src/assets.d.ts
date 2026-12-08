// Asset imports handled by Bun's bundler (file loader → hashed URL; CSS → bundled stylesheet).
declare module '*.css';
declare module '*.mp3' { const url: string; export default url; }
declare module '*.svg' { const url: string; export default url; }
