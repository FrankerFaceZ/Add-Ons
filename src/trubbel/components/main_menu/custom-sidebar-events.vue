<template lang="html">
  <section class="ffz--widget">
    <div v-if="item.description" class="tw-c-text-alt-2 tw-mg-b-1">
      <markdown :source="t(item.desc_i18n_key || `${item.i18n_key}.description`, item.description)" />
    </div>
    <div v-for="group in groups" :key="group.name" class="tw-mg-b-1">
      <p class="tw-c-text-alt-2 tw-font-size-7 tw-strong tw-pd-b-05" style="text-transform: uppercase; letter-spacing: 0.05em">
        {{ group.name }}
      </p>

      <div v-for="event in group.events" :key="event.key" class="tw-mg-y-05">
        <div class="ffz-checkbox">
          <input
            :id="'ts-event-' + event.key"
            type="checkbox"
            class="ffz-checkbox__input"
            :checked="hidden.indexOf(event.key) === -1"
            @change="toggle(event.key)"
          />
          <label :for="'ts-event-' + event.key" class="ffz-checkbox__label">
            <span class="tw-mg-l-1">{{ event.title }}</span>
          </label>
        </div>
        <p v-if="event.description" class="tw-c-text-alt-2" style="padding-left: 2.8rem">
          {{ event.description }}
        </p>
      </div>
    </div>

    <div class="tw-flex tw-align-items-center tw-pd-t-05" style="border-top: 0.1rem solid var(--color-border-base); gap: 0.8rem">
      <button class="tw-button tw-button--text" @click="showAll">
        <span class="tw-button__text">Show All</span>
      </button>
      <button class="tw-button tw-button--text" @click="hideAll">
        <span class="tw-button__text">Hide All</span>
      </button>
    </div>
  </section>
</template>

<script>
export default {
  props: ["item", "context"],

  data() {
    return {
      groups: this.item.groups,
      hidden: this.item.getHidden().slice()
    };
  },

  created() {
    this.unsubscribe = this.item.subscribe(() => {
      this.hidden = this.item.getHidden().slice();
    });
  },

  beforeDestroy() {
    if (this.unsubscribe) this.unsubscribe();
    this.unsubscribe = null;
  },

  methods: {
    save(list) {
      this.hidden = list;
      this.item.setHidden(list);
    },

    toggle(key) {
      const list = this.hidden.slice(),
        idx = list.indexOf(key);

      if (idx === -1) list.push(key);
      else list.splice(idx, 1);

      this.save(list);
    },

    showAll() {
      this.save([]);
    },

    hideAll() {
      const all = [];
      for (const group of this.groups) for (const event of group.events) all.push(event.key);

      this.save(all);
    }
  }
};
</script>