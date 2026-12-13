<script setup lang="ts">
import { CONSENT_DOCUMENTS, type OwnerAction, pluralForm } from '@obnovimo/shared';

/** Everything that changes the state of a project. Shows only what is possible right now. */
type Choice = Exclude<OwnerAction, 'SUBMIT'> | 'DELETE';

interface Text {
  title: string;
  text: string;
  label: string;
  danger?: boolean;
  /** Asked first when it can't be undone or when other people will notice. */
  confirm?: { title: string; text: string[]; label: string };
  done: string;
}

const TEXTS: Record<Choice, Text> = {
  REPUBLISH: {
    title: 'Prikaži projekat',
    text: 'Odmah će ponovo biti javan, na istoj adresi kao i pre.',
    label: 'Ponovo prikaži',
    done: 'Projekat je ponovo javan.',
  },
  START: {
    title: 'Radovi su počeli',
    text: 'Ljudi će videti da je obnova u toku. I dalje mogu da pomognu.',
    label: 'Obnova je počela',
    done: 'Zabeleženo je da je obnova počela. Srećno!',
  },
  COMPLETE: {
    title: 'Dom je obnovljen',
    text: 'Zatvaraju se ponude i više se ne prikazuje Vaš kontakt. Ako zatreba, projekat može ponovo da se otvori.',
    label: 'Obnova je završena',
    confirm: {
      title: 'Obnova je završena?',
      text: ['Otvorene ponude će biti zatvorene, a Vaš broj telefona se više neće prikazivati.'],
      label: 'Da, obnova je završena',
    },
    done: 'Čestitamo! Projekat je označen kao završen.',
  },
  REOPEN: {
    title: 'Ipak je potrebno još nešto?',
    text: 'Projekat će ponovo biti među onima kojima je pomoć potrebna.',
    label: 'Ponovo otvori projekat',
    done: 'Projekat je ponovo otvoren.',
  },
  WITHDRAW: {
    title: 'Treba još nešto da izmenite?',
    text: 'Dok je na pregledu, projekat ne može da se menja. Povucite ga, izmenite i ponovo pošaljite.',
    label: 'Povuci sa pregleda',
    confirm: {
      title: 'Povući projekat sa pregleda?',
      text: ['Kada završite izmene, ponovo ga pošaljite. Tada opet čeka pregled.'],
      label: 'Povuci',
    },
    done: 'Projekat je povučen sa pregleda. Sada možete da ga izmenite.',
  },
  UNPUBLISH: {
    title: 'Privremeno sakrij',
    text: 'Projekat odmah nestaje sa sajta, zajedno sa kontaktom i fotografijama. Ništa se ne briše.',
    label: 'Sakrij projekat',
    confirm: {
      title: 'Sakriti projekat?',
      text: [
        'Dok je sakriven, niko ne može da ga pronađe ni da Vam pošalje novu ponudu. Možete da ga vratite kad god želite.',
      ],
      label: 'Sakrij',
    },
    done: 'Projekat je sakriven. Niko osim Vas i administratora ne može da ga vidi.',
  },
  ARCHIVE: {
    title: 'Arhiviraj',
    text: 'Projekat više neće biti javan, a Vaš broj telefona se briše iz njega. To ne može da se vrati.',
    label: 'Arhiviraj projekat',
    danger: true,
    confirm: {
      title: 'Arhivirati projekat?',
      text: [
        'Projekat ne može da se vrati iz arhive. Broj telefona se briše iz njega, a otvorene ponude se zatvaraju.',
      ],
      label: 'Arhiviraj',
    },
    done: 'Projekat je arhiviran.',
  },
  DELETE: {
    title: 'Obriši',
    text: 'Projekat još nije bio javan, pa može sasvim da se obriše.',
    label: 'Obriši projekat',
    danger: true,
    confirm: {
      title: 'Obrisati projekat?',
      text: ['Biće trajno obrisano sve što ste uneli, zajedno sa fotografijama.'],
      label: 'Obriši',
    },
    done: 'Projekat je obrisan.',
  },
};

const api = useApi();
const notice = useNotice();
const { project } = useManagedProject();
const { isRunning, run } = useAction();

const choices = computed(() => {
  const { availableActions, publishedAt, status } = project.value;
  const canDelete = publishedAt === null && status !== 'PENDING_REVIEW';
  return (Object.keys(TEXTS) as Choice[]).filter((choice) => {
    if (choice === 'DELETE') return canDelete;
    // Nobody has seen it yet, so there is nothing worth keeping in an archive.
    if (choice === 'ARCHIVE' && canDelete) return false;
    return availableActions.includes(choice);
  });
});

/** Needs that the family hasn't confirmed as completely received. */
const unconfirmed = computed(() => {
  const { materials, services } = project.value.progress;
  return materials.total - materials.fulfilled + services.total - services.fulfilled;
});

/**
 * A hidden or finished project keeps the number and the consent, so both come back with it. The
 * family may have agreed months ago.
 */
function bringsNumberBack(choice: Choice): boolean {
  const { contact, completedAt } = project.value;
  if (!contact?.isPublic) return false;
  return choice === 'REOPEN' || (choice === 'REPUBLISH' && completedAt === null);
}

const asking = ref<Choice | null>(null);
const showcase = ref(false);

function choose(choice: Choice): void {
  if (!TEXTS[choice].confirm) {
    void act(choice);
    return;
  }
  showcase.value = project.value.showcaseConsent;
  asking.value = choice;
}

async function act(choice: Choice): Promise<void> {
  const { id } = project.value;
  const isDone = await run(async () => {
    if (choice === 'DELETE') {
      await api.projects.deleteDraft(id);
      return;
    }
    project.value = await api.projects.transition(id, {
      action: choice,
      ...(choice === 'COMPLETE' && { showcaseConsent: showcase.value }),
    });
  }, TEXTS[choice].done);
  if (!isDone) return;
  asking.value = null;
  if (choice === 'DELETE') {
    await navigateTo('/nalog');
    notice.success(TEXTS.DELETE.done);
  }
}
</script>

<template>
  <section v-if="choices.length > 0" aria-labelledby="actions-title">
    <h2 id="actions-title" class="text-h3">Šta dalje?</h2>
    <ul class="border-ink mt-4 border-t-2">
      <li
        v-for="choice in choices"
        :key="choice"
        class="border-rule flex flex-wrap items-center gap-x-6 gap-y-3 border-b py-4"
      >
        <div class="min-w-0 flex-1 basis-72">
          <p class="font-semibold">{{ TEXTS[choice].title }}</p>
          <p class="text-ink-soft">
            {{ TEXTS[choice].text }}
            <template v-if="bringsNumberBack(choice)"
              >Sa njim će ponovo biti javan i Vaš broj telefona.</template
            >
          </p>
        </div>
        <UiButton
          :variant="TEXTS[choice].danger ? 'danger' : 'secondary'"
          :loading="isRunning && asking === null"
          @click="choose(choice)"
          >{{ TEXTS[choice].label }}</UiButton
        >
      </li>
    </ul>

    <UiConfirm
      v-if="asking && TEXTS[asking].confirm"
      :model-value="true"
      :title="TEXTS[asking].confirm?.title ?? ''"
      :confirm-label="TEXTS[asking].confirm?.label ?? ''"
      :danger="TEXTS[asking].danger ?? false"
      :running="isRunning"
      @update:model-value="asking = null"
      @confirm="act(asking)"
    >
      <p v-for="text in TEXTS[asking].confirm?.text" :key="text">{{ text }}</p>
      <p v-if="asking === 'COMPLETE' && unconfirmed > 0">
        Za {{ unconfirmed }} {{ pluralForm(unconfirmed, ['stavku', 'stavke', 'stavki']) }} niste
        potvrdili da je sve stiglo. Ako jeste, prvo to potvrdite: na stranici završene obnove ostaje
        samo ono što ste potvrdili.
      </p>
      <UiCheckbox
        v-if="asking === 'COMPLETE'"
        v-model="showcase"
        name="showcaseConsent"
        :label="CONSENT_DOCUMENTS.COMPLETED_SHOWCASE.text"
        hint="Ako ovo ne označite, projekat više neće biti javan."
      />
    </UiConfirm>
  </section>
</template>
