// Use the incumbent Vue instance; do not ship or create a second Vue runtime.
import {
  b as defineComponent,
  r as ref,
  A as onMounted,
  R as onUnmounted,
  f as createVNode,
} from "./index-BNKpMkh4.js";
import { mountSongPreview } from "./song-preview-player-v2.js";

export const SongPreviewTab = defineComponent({
  name: "SongPreviewTab",
  props: { song: { type: Object, required: true } },
  setup(props) {
    const container = ref(null);
    let widget;
    onMounted(() => {
      widget = mountSongPreview(container.value, props.song);
    });
    onUnmounted(() => {
      widget?.destroy();
      widget = null;
    });
    return () => createVNode("div", {
      ref: container,
      class: "song-preview-mount",
    });
  },
});
