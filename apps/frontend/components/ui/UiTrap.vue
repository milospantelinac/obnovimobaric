<script setup lang="ts">
/** A field that people never see. Programs that fill in everything give themselves away. */
const model = defineModel<string | undefined>({ required: true });
const id = useId();
</script>

<template>
  <div class="absolute -left-[999rem]" aria-hidden="true">
    <label :for="id">Ostavite prazno</label>
    <input :id="id" v-model="model" type="text" name="trap" tabindex="-1" autocomplete="off" />
  </div>
</template>
