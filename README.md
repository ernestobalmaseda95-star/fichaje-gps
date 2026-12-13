# ⏱ Control horario con GPS

Demo de una aplicación de **registro de jornada con geolocalización** para empresas con personal en obras, tiendas o en la calle.

**👉 Demo en directo:** https://ernestobalmaseda95-star.github.io/fichaje-gps/

## Qué hace

- **App del trabajador:** fichar entrada y salida con un botón. Se toma la ubicación del móvil y se comprueba si está dentro del radio del centro de trabajo asignado. Si no hay permiso de ubicación, el fichaje se guarda igualmente marcado como «sin GPS».
- **Panel de oficina:** estado del equipo en tiempo real (trabajando, ha salido, sin fichar), alta de trabajadores y de centros de trabajo con coordenadas y radio, botón «usar mi ubicación».
- **Informe mensual:** horas por trabajador y día, incidencias de fichajes fuera de radio, exportación a Excel (CSV) e impresión a PDF. Pensado para el registro de jornada obligatorio.

## Tecnología

- React 19 + Vite
- API de geolocalización del navegador y cálculo de distancias con la fórmula del haversine
- Sin servidor: los datos se guardan en `localStorage` para que la demo funcione sola. En producción esto se conecta a una API con PostgreSQL, autenticación y roles (así funciona la versión real que mantengo para una empresa de telecomunicaciones).

## Probarlo en local

```bash
npm install
npm run dev
```
