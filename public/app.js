const lista = document.getElementById('lista');
const aviso = document.getElementById('aviso');
const errorEl = document.getElementById('error');
const resumen = document.getElementById('resumen');
const campo = document.getElementById('titulo');

function mostrarError(mensaje) {
  errorEl.textContent = mensaje || '';
  errorEl.hidden = !mensaje;
}

async function api(ruta, opciones) {
  const r = await fetch(ruta, opciones);
  if (!r.ok) {
    const cuerpo = await r.json().catch(() => ({}));
    throw new Error(cuerpo.error || `Error ${r.status}`);
  }
  return r.status === 204 ? null : r.json();
}

function crearItem(tarea) {
  const li = document.createElement('li');
  if (tarea.completada) li.className = 'hecha';
  const texto = document.createElement('span'); // textContent evita inyección de HTML (XSS)
  texto.textContent = tarea.titulo;
  texto.onclick = () => accion(() => api(`/api/tareas/${tarea.id}`, { method: 'PATCH' }));
  const borrar = document.createElement('button');
  borrar.className = 'borrar';
  borrar.textContent = 'Eliminar';
  borrar.onclick = () => accion(() => api(`/api/tareas/${tarea.id}`, { method: 'DELETE' }));
  li.append(texto, borrar);
  return li;
}

async function cargar() {
  try {
    const tareas = await api('/api/tareas');
    aviso.hidden = true;
    lista.replaceChildren(...tareas.map(crearItem));
    const hechas = tareas.filter(t => t.completada).length;
    resumen.textContent = `${tareas.length} tareas, ${hechas} completadas`;
  } catch {
    /* sin API (GitHub Pages): modo estático */
  }
}

async function accion(fn) {
  try { mostrarError(''); await fn(); } catch (e) { mostrarError(e.message); }
  cargar();
}

document.getElementById('formulario').onsubmit = (e) => {
  e.preventDefault();
  accion(async () => {
    await api('/api/tareas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ titulo: campo.value }) });
    campo.value = '';
  });
};

cargar();
