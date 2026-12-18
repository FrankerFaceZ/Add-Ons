<template>
  <img class="ts-folder__avatar" :src="item.avatar" :alt="item.displayName" />
</template>

<script>
import TsCard from "./ts-card.vue";

export default {
  extends: TsCard,
  showTooltipName: true
};
</script>