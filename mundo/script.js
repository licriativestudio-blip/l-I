/* Interações e galeria */
(function () {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Reveal-on-scroll: observer único, com fallback.
  const revealItems = document.querySelectorAll(".rv");
  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealItems.forEach((el, i) => {
      el.style.transitionDelay = reduceMotion ? "0s" : (i % 4) * 0.06 + "s";
      revealObserver.observe(el);
    });
  } else {
    revealItems.forEach(el => el.classList.add("in"));
  }

  // Navegação inferior.
  const tabs = [...document.querySelectorAll(".dock a.t")];
  const sections = tabs.map(tab => document.querySelector(tab.getAttribute("href")));
  let scrollQueued = false;
  function updateActiveTab() {
    const y = window.innerHeight * 0.45;
    let current = -1;
    sections.forEach((section, i) => {
      if (section && section.getBoundingClientRect().top < y) current = i;
    });
    tabs.forEach((tab, i) => tab.classList.toggle("on", i === current));
    scrollQueued = false;
  }
  window.addEventListener("scroll", () => {
    if (!scrollQueued) {
      scrollQueued = true;
      window.requestAnimationFrame(updateActiveTab);
    }
  }, { passive: true });
  updateActiveTab();

  // Molduras proporcionais.
  function fitBox(img, min, max) {
    const apply = () => {
      if (!img.naturalWidth || !img.naturalHeight || !img.parentNode) return;
      const ratio = Math.min(max, Math.max(min, img.naturalWidth / img.naturalHeight));
      img.parentNode.style.aspectRatio = ratio;
      img.parentNode.classList.add("fit");
    };
    if (img.complete) apply(); else img.addEventListener("load", apply, { once: true });
  }
  document.querySelectorAll(".ph img").forEach(img => fitBox(img, 0.75, 2));
  document.querySelectorAll(".portrait img").forEach(img => fitBox(img, 0.6, 1.5));

  // Galeria.
  const lb = document.getElementById("lb");
  if (lb) {
    const image = document.getElementById("lbImg");
    const thumbs = document.getElementById("thumbs");
    const titleEl = document.getElementById("lbTitle");
    const countEl = document.getElementById("lbCount");
    const emptyEl = document.getElementById("lbEmpty");
    const folderEl = document.getElementById("lbFolder");
    const cache = Object.create(null);
    let list = [], index = 0, probeToken = 0;

    function probe(category) {
      if (cache[category]) return Promise.resolve(cache[category]);
      return new Promise(resolve => {
        const found = [];
        let number = 1;
        const next = () => {
          if (number > 60) {
            cache[category] = found;
            resolve(found);
            return;
          }
          const src = `fotos/${category}/${number}.jpg`;
          const test = new Image();
          test.onload = () => { found.push(src); number++; next(); };
          test.onerror = () => { cache[category] = found; resolve(found); };
          test.src = src;
        };
        next();
      });
    }

    function show(i) {
      if (!list.length) return;
      index = (i + list.length) % list.length;
      image.classList.add("out");
      window.setTimeout(() => {
        image.src = list[index];
        image.classList.remove("out");
      }, 140);
      image.alt = `${titleEl.textContent}, fotografia ${index + 1}`;
      countEl.textContent = `${index + 1} / ${list.length}`;
      [...thumbs.children].forEach((thumb, k) => thumb.classList.toggle("on", k === index));
      const active = thumbs.children[index];
      if (active?.scrollIntoView) active.scrollIntoView({ inline: "center", block: "nearest" });
    }

    async function open(category, title) {
      const token = ++probeToken;
      titleEl.textContent = title;
      countEl.textContent = "Carregando fotografias…";
      thumbs.replaceChildren();
      image.removeAttribute("src");
      image.style.display = "none";
      emptyEl.style.display = "none";
      folderEl.textContent = category;
      lb.classList.add("open");
      lb.setAttribute("aria-hidden", "false");
      document.body.classList.add("noscroll");
      const photos = await probe(category);
      if (token !== probeToken || !lb.classList.contains("open")) return;
      list = photos;
      if (!photos.length) {
        countEl.textContent = "";
        emptyEl.style.display = "block";
        return;
      }
      image.style.display = "";
      photos.forEach((src, k) => {
        const thumb = new Image();
        thumb.loading = "lazy";
        thumb.decoding = "async";
        thumb.alt = `${title}, miniatura ${k + 1}`;
        thumb.src = src;
        thumb.addEventListener("click", () => show(k));
        thumbs.appendChild(thumb);
      });
      show(0);
    }

    function close() {
      probeToken++;
      lb.classList.remove("open");
      lb.setAttribute("aria-hidden", "true");
      document.body.classList.remove("noscroll");
    }

    document.querySelectorAll("[data-cat]").forEach(card => {
      card.addEventListener("click", () => open(card.dataset.cat, card.dataset.title));
      if (card.tagName !== "A") {
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");
        card.addEventListener("keydown", event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            open(card.dataset.cat, card.dataset.title);
          }
        });
      }
    });
    document.getElementById("lbClose")?.addEventListener("click", close);
    document.getElementById("lbPrev")?.addEventListener("click", () => show(index - 1));
    document.getElementById("lbNext")?.addEventListener("click", () => show(index + 1));
    lb.addEventListener("click", event => {
      if (event.target === lb || event.target.id === "stage") close();
    });
    window.addEventListener("keydown", event => {
      if (!lb.classList.contains("open")) return;
      if (event.key === "Escape") close();
      if (event.key === "ArrowLeft") show(index - 1);
      if (event.key === "ArrowRight") show(index + 1);
    });
    let touchStart = null;
    document.getElementById("stage")?.addEventListener("touchstart", event => {
      touchStart = event.touches[0].clientX;
    }, { passive: true });
    document.getElementById("stage")?.addEventListener("touchend", event => {
      if (touchStart === null) return;
      const delta = event.changedTouches[0].clientX - touchStart;
      touchStart = null;
      if (Math.abs(delta) > 50) show(index + (delta < 0 ? 1 : -1));
    }, { passive: true });
  }

  // Formulário: abre WhatsApp com os dados preenchidos, sem enviar dados a servidor.
  const form = document.getElementById("cform");
  if (form) {
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const message = [
        "Olá! Vim pelo site Mundo em Perspectiva.",
        `Nome: ${data.get("nome")}`,
        `E-mail: ${data.get("email")}`,
        `Telefone: ${data.get("telefone")}`,
        `Serviço: ${data.get("servico")}`,
        `Mensagem: ${data.get("mensagem")}`
      ].join("\n");
      const url = "https://wa.me/5522997023811?text=" + encodeURIComponent(message);
      window.open(url, "_blank", "noopener,noreferrer");
      const status = form.querySelector(".ok");
      if (status) {
        status.textContent = "Sua mensagem foi preparada no WhatsApp. Revise e toque em enviar.";
        status.style.display = "block";
      }
    });
  }

  // Corrige links de contato sem depender de JavaScript externo.
  document.querySelectorAll('a[href="https://wa.me/55DDDNUMERO"]').forEach(a => a.href = "https://wa.me/5522997023811");
  document.querySelectorAll('a[href="mailto:seuemail@exemplo.com"]').forEach(a => a.href = "mailto:mundoemperspectivafoto@gmail.com");
  document.querySelectorAll('a[href="https://instagram.com/seu_usuario"]').forEach(a => {
    a.textContent = "Instagram (adicionar perfil)";
    a.removeAttribute("href");
    a.setAttribute("aria-disabled", "true");
  });
})();

/* Esfera 3D carregada apenas quando a área do hero entra na tela. */
(async function initLazySphere() {
  const host = document.getElementById("sphere");
  if (!host) return;

  const start = async () => {
    if (host.dataset.started) return;
    host.dataset.started = "true";
    try {
      const THREE = await import("three");
      const { FOTOS } = await import("./esfera.js");
      if (!FOTOS.length) return;

      const mobile = window.matchMedia("(max-width: 700px)").matches;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const renderer = new THREE.WebGLRenderer({
        alpha: true, antialias: !mobile, powerPreference: "low-power"
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5));
      host.appendChild(renderer.domElement);

      const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
      camera.position.z = 12;
      const scene = new THREE.Scene();
      const group = new THREE.Group();
      scene.add(group);

      const count = mobile ? 14 : 20;
      const planes = [];
      const shadowCanvas = document.createElement("canvas");
      shadowCanvas.width = shadowCanvas.height = 64;
      const context = shadowCanvas.getContext("2d");
      const gradient = context.createRadialGradient(32, 32, 10, 32, 32, 32);
      gradient.addColorStop(0, "rgba(0,0,0,.65)");
      gradient.addColorStop(1, "rgba(0,0,0,0)");
      context.fillStyle = gradient;
      context.fillRect(0, 0, 64, 64);
      const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
      const loader = new THREE.TextureLoader();
      let radius = 3, size = 1.4;

      for (let i = 0; i < count; i++) {
        const material = new THREE.MeshBasicMaterial({
          color: 0x1b1b1d, transparent: true, side: THREE.DoubleSide, depthWrite: false
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
        const y = i * (2 / count) - 1 + 1 / count;
        const ring = Math.sqrt(1 - y * y);
        const angle = Math.PI * (3 - Math.sqrt(5)) * i;
        mesh.userData = {
          dir: new THREE.Vector3(Math.cos(angle) * ring, y, Math.sin(angle) * ring),
          aspect: 1.5, mat: material, shadow: null
        };
        const shadowMaterial = new THREE.MeshBasicMaterial({
          map: shadowTexture, transparent: true, depthWrite: false
        });
        const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMaterial);
        shadow.position.set(.05, -.09, -.25);
        shadow.scale.set(1.5, 1.5, 1);
        mesh.add(shadow);
        mesh.userData.shadow = shadow;
        loader.load(FOTOS[i % FOTOS.length], texture => {
          texture.colorSpace = THREE.SRGBColorSpace;
          material.map = texture;
          material.color.set(0xffffff);
          material.needsUpdate = true;
          mesh.userData.aspect = texture.image.width / texture.image.height;
          layout();
        });
        group.add(mesh);
        planes.push(mesh);
      }

      function layout() {
        planes.forEach(mesh => {
          mesh.position.copy(mesh.userData.dir).multiplyScalar(radius);
          const aspect = mesh.userData.aspect;
          mesh.scale.set(aspect >= 1 ? size : size * aspect,
                         aspect >= 1 ? size / aspect : size, 1);
        });
      }

      function resize() {
        const width = host.clientWidth, height = host.clientHeight;
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        const k = (24 * Math.tan(Math.PI / 6)) / height;
        const base = Math.min(width, height);
        radius = k * base * (width < 700 ? .37 : .42);
        size = k * base * .15;
        layout();
      }
      resize();
      const resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(host);

      let vx = 0, vy = 0, dragging = false, lastX = 0, lastY = 0, idle = true;
      host.addEventListener("pointerdown", event => {
        dragging = true; idle = false; lastX = event.clientX; lastY = event.clientY;
        host.setPointerCapture?.(event.pointerId);
      });
      host.addEventListener("pointerup", () => dragging = false);
      host.addEventListener("pointercancel", () => dragging = false);
      host.addEventListener("pointermove", event => {
        if (!dragging) return;
        vx += (event.clientX - lastX) * .0012;
        vy += (event.clientY - lastY) * .0012;
        lastX = event.clientX; lastY = event.clientY;
      });

      const qy = new THREE.Quaternion(), qx = new THREE.Quaternion();
      const yAxis = new THREE.Vector3(0, 1, 0), xAxis = new THREE.Vector3(1, 0, 0);
      const inverse = new THREE.Quaternion(), vector = new THREE.Vector3();
      let visible = true, raf = 0, lastFrame = 0;
      const visibilityObserver = new IntersectionObserver(entries => {
        visible = entries.some(entry => entry.isIntersecting);
        if (visible && !document.hidden) animate();
        else if (raf) cancelAnimationFrame(raf);
      });
      visibilityObserver.observe(host);
      document.addEventListener("visibilitychange", () => {
        if (document.hidden && raf) cancelAnimationFrame(raf);
        else if (visible) animate();
      });

      function animate(timestamp = 0) {
        if (!visible || document.hidden || raf) return;
        raf = requestAnimationFrame(now => {
          raf = 0;
          if (!visible || document.hidden) return;
          const delta = lastFrame ? Math.min(2, (now - lastFrame) / 16.67) : 1;
          lastFrame = now;
          if (idle && !reduced) vx += .00012 * delta;
          qy.setFromAxisAngle(yAxis, vx * delta);
          qx.setFromAxisAngle(xAxis, vy * delta);
          group.quaternion.premultiply(qy).premultiply(qx);
          vx *= Math.pow(.94, delta); vy *= Math.pow(.94, delta);
          inverse.copy(group.quaternion).invert();
          planes.forEach(mesh => {
            mesh.quaternion.copy(inverse);
            vector.copy(mesh.userData.dir).applyQuaternion(group.quaternion);
            const front = .5 + .5 * vector.z;
            let opacity = 1;
            if (vector.z > 0) {
              const distance = Math.min(1, Math.hypot(vector.x, vector.y) / .62);
              opacity = .1 + .9 * distance * distance * (3 - 2 * distance);
            }
            mesh.userData.mat.opacity = opacity;
            if (mesh.userData.mat.map) mesh.userData.mat.color.setScalar(.4 + .6 * front);
            mesh.userData.shadow.material.opacity = opacity * (.35 + .65 * front);
          });
          renderer.render(scene, camera);
          animate(now);
        });
      }
      if (reduced) renderer.render(scene, camera);
      else animate();
    } catch (error) {
      console.error("Não foi possível carregar a esfera 3D:", error);
      host.classList.add("sphere-fallback");
    }
  };

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        start();
      }
    }, { rootMargin: "120px" });
    observer.observe(host);
  } else {
    start();
  }
})();
