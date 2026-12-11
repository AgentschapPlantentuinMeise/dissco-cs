import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IMAGE_UPLOAD_MIME_TYPES, MAX_SITE_IMAGE_CREDIT_LENGTH, SiteImageDto, SiteImageKey, imageFileSchema } from '@dissco-cs/shared-types';
import { siteImagesApi } from '../../../api/cs-client/site-images';
import { siteImageKeys, siteImageQueries } from '../../../api/queries/site-images';
import { Button } from '../../../components/ui/Button';
import { DeleteIconButton } from '../../../components/ui/DeleteIconButton';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { SaveButton } from '../../../components/ui/SaveButton';
import { CancelButton } from '../../../components/ui/CancelButton';
import { IconButton } from '../../../components/ui/IconButton';
import { LuPencil } from 'react-icons/lu';
import { SavedNotice } from '../../../components/ui/SavedNotice';
import { PageHeader } from '../../../components/layout/PageHeader';
import { PageBody } from '../../../components/layout/PageBody';
import { ManageLoadError } from '../ManageLoadError';
import { failedToLoad } from '../../../api/query-state';
import { rowHoverClass } from '../../../components/ui/list-styles';
import { inputClass } from '../../../components/ui/input-styles';
import { FieldErrorText } from '../../../components/ui/FormField';
import { useSiteName } from '../../../hooks/use-site-name';
import { currentInitialIcon } from '../../../utility/site-theme';

const LABEL_KEY: Record<SiteImageKey, string> = {
  logo: 'sm_site_images_logo',
  icon: 'sm_site_images_icon',
  home: 'sm_site_images_page_home',
  institutions: 'nav_institutions',
  about: 'sm_pages_page_about',
};

const HEADER_PHOTO_KEYS: SiteImageKey[] = ['home', 'institutions', 'about'];

// The site's logo (navbar and footer), its browser-tab icon, and the photo in the header of Home, Institutions and
// About: choose, replace or remove each image, and the credit of a photo.
export function SiteImages() {
  const { t } = useTranslation('dissco-cs');
  const imagesQuery = useQuery(siteImageQueries.list());
  const images = imagesQuery.data;
  const imageFor = (key: SiteImageKey) => images?.find(image => image.key === key);

  if (failedToLoad(imagesQuery)) {
    return <ManageLoadError />;
  }

  return (
    <>
      <PageBody>
        <PageHeader
          variant="plain"
          back={{ href: '/manage', label: t('sm_back_to_hub') }}
          title={t('sm_site_images_title')}
          lead={t('sm_site_images_intro')}
        />

      <ul className="list-none m-0 p-0 bg-surface border-t border-line divide-y divide-line-subtle">
        <SiteImageRow imageKey="logo" image={imageFor('logo')} hint={t('sm_site_images_logo_hint')} />
        <SiteImageRow imageKey="icon" image={imageFor('icon')} hint={t('sm_site_images_icon_hint')} />
      </ul>

      <h3 className="text-base font-semibold text-strong mt-6 mb-1">{t('sm_site_images_photos_title')}</h3>
      <p className="text-sm text-muted mt-0 mb-3 max-w-[70ch]">{t('sm_site_images_photos_hint')}</p>
      <ul className="list-none m-0 p-0 bg-surface border-t border-line divide-y divide-line-subtle">
        {HEADER_PHOTO_KEYS.map(key => (
          <SiteImageRow key={key} imageKey={key} image={imageFor(key)} />
        ))}
      </ul>
      </PageBody>
    </>
  );
}

function SiteImageRow({ imageKey, image, hint }: { imageKey: SiteImageKey; image: SiteImageDto | undefined; hint?: string }) {
  const { t } = useTranslation('dissco-cs');
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draftCredit, setDraftCredit] = useState(image?.credit ?? '');
  const [invalidFile, setInvalidFile] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [editingCredit, setEditingCredit] = useState(false);
  const onWritten = () => queryClient.invalidateQueries({ queryKey: siteImageKeys.all });
  const isLogo = imageKey === 'logo';
  const isIcon = imageKey === 'icon';
  const siteName = useSiteName();

  // Follows the saved credit (after a save, or a delete that clears it), not every keystroke.
  useEffect(() => setDraftCredit(image?.credit ?? ''), [image?.credit]);

  const { mutate: upload, isPending: uploading } = useMutation({
    mutationFn: (file: File) => siteImagesApi.uploadFile(imageKey, file),
    onSuccess: onWritten,
    meta: { errorMessage: 'error_upload_failed' },
  });

  const { mutate: saveCredit, isPending: savingCredit, isSuccess: creditSaved } = useMutation({
    mutationFn: () => siteImagesApi.setCredit(imageKey, draftCredit),
    onSuccess: () => {
      setEditingCredit(false);
      return onWritten();
    },
  });

  const cancelCredit = () => {
    setDraftCredit(image?.credit ?? '');
    setEditingCredit(false);
  };

  const { mutate: deleteFile } = useMutation({
    mutationFn: () => siteImagesApi.deleteFile(imageKey),
    onSuccess: onWritten,
    meta: { errorMessage: 'error_delete_failed' },
  });

  const onPickFile = (file: File) => {
    const valid = imageFileSchema.safeParse(file).success;
    setInvalidFile(!valid);
    if (valid) {
      upload(file);
    }
  };

  const label = t(LABEL_KEY[imageKey]);
  // A logo is shown whole on white, like in the navbar; an icon as the square it is in a browser
  // tab; a photo fills its box, like in the header.
  const previewClass = isLogo
    ? 'w-40 h-[60px] bg-surface border border-line bg-contain bg-no-repeat bg-center bg-origin-content p-2'
    : isIcon
      ? 'w-[60px] h-[60px] bg-contain bg-no-repeat bg-center'
      : 'w-40 h-[90px] bg-cs-primary/10 bg-cover bg-center';
  // Without an icon of its own, the site uses the first letter of its name: show that one.
  const previewUrl = image
    ? siteImagesApi.fileUrl(imageKey, image.updatedAt)
    : isIcon
      ? currentInitialIcon(siteName)
      : null;

  // Preview, then name and hint, then the actions: the first and last column have a fixed width, so
  // the previews and buttons line up across rows whatever the image or text. Stacked on a phone.
  return (
    <li className={`grid grid-cols-1 md:grid-cols-[160px_minmax(0,1fr)_140px] items-start gap-3 md:gap-6 px-4 py-4 ${rowHoverClass}`}>
      <div className="w-40 grid place-items-center">
        <div
          className={`rounded grid place-items-center text-xs text-muted ${previewClass}`}
          style={previewUrl ? { backgroundImage: `url("${previewUrl}")` } : undefined}
        >
          {!previewUrl && t('sm_site_images_none')}
        </div>
      </div>

      <div className="flex flex-col gap-1 min-w-0">
        <span className="font-semibold">{label}</span>
        {hint && <span className="text-sm text-muted max-w-[70ch]">{hint}</span>}
        {invalidFile && <FieldErrorText>{t('common_invalid_image_file')}</FieldErrorText>}

        {/* The credit is edited rarely, so it is text with a pencil until clicked: otherwise its
            Save button would compete with Replace as the main action of the row. */}
        {image && !isLogo && !isIcon && (editingCredit ? (
          <span className="flex flex-wrap items-center gap-2 mt-1">
            <input
              type="text"
              value={draftCredit}
              onChange={e => setDraftCredit(e.target.value)}
              maxLength={MAX_SITE_IMAGE_CREDIT_LENGTH}
              aria-label={t('sm_site_images_credit_label')}
              placeholder={t('sm_site_images_credit_placeholder')}
              className={`${inputClass} w-72 max-w-full`}
              autoFocus
            />
            <SaveButton onClick={() => saveCredit()} loading={savingCredit} disabled={draftCredit === (image.credit ?? '')} />
            <CancelButton onClick={cancelCredit} />
          </span>
        ) : (
          <span className="flex flex-wrap items-center gap-1 text-sm text-muted">
            {image.credit ? (
              <>
                {t('sm_site_images_credit_value', { credit: image.credit })}
                <IconButton icon={LuPencil} label={t('common_edit')} onClick={() => setEditingCredit(true)} />
              </>
            ) : (
              <Button variant="text" size="sm" onClick={() => setEditingCredit(true)}>
                {t('sm_site_images_credit_add')}
              </Button>
            )}
            {creditSaved && <SavedNotice />}
          </span>
        ))}
      </div>

      <span className="flex items-center gap-2">
        <Button variant="secondary" size="sm" loading={uploading} onClick={() => fileInputRef.current?.click()}>
          {image ? t('sm_site_images_replace') : t('sm_site_images_choose')}
        </Button>
        {image && <DeleteIconButton onClick={() => setConfirmingDelete(true)} />}
      </span>

      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_UPLOAD_MIME_TYPES.join(',')}
        className="hidden"
        onChange={e => {
          const file = e.target.files?.[0];
          if (file) {
            onPickFile(file);
          }
          e.target.value = '';
        }}
      />

      {confirmingDelete && (
        <ConfirmDialog
          title={t('sm_site_images_delete_title', { image: label })}
          message={t('sm_site_images_delete_message')}
          confirmLabel={t('common_delete')}
          cancelLabel={t('common_cancel')}
          onConfirm={() => {
            setConfirmingDelete(false);
            deleteFile();
          }}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </li>
  );
}
