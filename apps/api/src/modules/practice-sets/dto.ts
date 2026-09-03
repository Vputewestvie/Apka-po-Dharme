export type CreatePracticeSetInput = {
  userId: string;
  title: string;
};

export type AddPracticeSetItemInput = {
  userId: string;
  setId: string;
  practiceId: string;
};

export type RemovePracticeSetItemInput = {
  userId: string;
  setId: string;
  itemId: string;
};

export type DeletePracticeSetInput = {
  userId: string;
  setId: string;
};
