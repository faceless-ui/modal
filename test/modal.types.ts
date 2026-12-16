import type React from 'react';
import { expectTypeOf } from 'vitest';

import type { ModalProps } from '../src/Modal/index.js';

expectTypeOf<ModalProps>().not.toHaveProperty('htmlElement');
expectTypeOf<ModalProps['modal']>().toEqualTypeOf<boolean | undefined>();
expectTypeOf<NonNullable<ModalProps['onOpen']>>().parameter(0).toEqualTypeOf<HTMLDialogElement>();
expectTypeOf<NonNullable<ModalProps['onClose']>>().parameter(0).toEqualTypeOf<React.SyntheticEvent<HTMLDialogElement>>();
expectTypeOf<NonNullable<ModalProps['onCancel']>>().parameter(0).toEqualTypeOf<React.SyntheticEvent<HTMLDialogElement>>();
