import { createApp } from "vue";
import { createPinia } from "pinia";
import "./style.css";
import "bootstrap/dist/css/bootstrap.css";
import App from "./App.vue";
import router from "./router";
import piniaPluginPersistedstate from "pinia-plugin-persistedstate";
import VueApexCharts from "vue3-apexcharts";

const app = createApp(App);
const pinia = createPinia();
pinia.use(piniaPluginPersistedstate);

app.use(pinia);
app.use(VueApexCharts);

app.use(router);
app.mount("#app");

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("/cdn-assets-worker.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
}
