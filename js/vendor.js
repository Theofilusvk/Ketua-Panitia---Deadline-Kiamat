import * as THREE from 'three';
import animeModule from 'animejs';

const anime = animeModule && animeModule.default ? animeModule.default : animeModule;
window.THREE = THREE;
window.anime = anime;

export { THREE, anime };
