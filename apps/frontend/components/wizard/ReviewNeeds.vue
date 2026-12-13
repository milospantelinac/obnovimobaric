<script setup lang="ts">
import { formatQuantity, type OwnerRequirement } from '@obnovimo/shared';

/** A bill of quantities, as it will be published. */
defineProps<{ needs: readonly OwnerRequirement[] }>();
</script>

<template>
  <ul>
    <li v-for="need in needs" :key="need.id" class="py-1">
      <div class="flex flex-wrap items-baseline">
        <span>{{ need.title }}</span>
        <span v-if="need.requiredQuantity !== null && need.unit" class="amount">
          <span class="leader" aria-hidden="true" />{{
            formatQuantity(need.requiredQuantity, need.unit)
          }}
        </span>
      </div>
      <p v-if="need.urgencyStatus === 'REQUESTED'" class="text-small text-ink-soft">
        Hitno, ako administrator potvrdi
      </p>
    </li>
  </ul>
</template>
