<template>
  <span class="ts-svg" />
</template>

<script>
const { setChildren } = FrankerFaceZ.utilities.dom;

export default {
  props: ["icon"],

  watch: {
    icon() {
      this.renderIcon();
    }
  },

  mounted() {
    this.renderIcon();
  },

  methods: {
    renderIcon() {
      setChildren(this.$el, this.icon instanceof Node ? this.icon.cloneNode(true) : []);
    }
  }
};
</script>