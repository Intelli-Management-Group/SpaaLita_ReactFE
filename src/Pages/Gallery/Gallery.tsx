import { useState, useEffect, useRef } from 'react';
import type { MouseEventHandler } from 'react';
import ImageGallery from 'react-image-gallery';
import 'react-image-gallery/styles/css/image-gallery.css';
import FacebookIcon from '@mui/icons-material/Facebook';
import TwitterIcon from '@mui/icons-material/Twitter';
import LinkedInIcon from '@mui/icons-material/LinkedIn';
import PinterestIcon from '@mui/icons-material/Pinterest';
import OpenInFullIcon from '@mui/icons-material/OpenInFull';
import ArrowBackIosIcon from '@mui/icons-material/ArrowBackIos';
import ArrowForwardIosIcon from '@mui/icons-material/ArrowForwardIos';
import { getAllGallery } from '../../Services/GalleryServices';
import GalleryVideo from '../../assets/video/Spaalita_new_video.mp4';
import './Gallery.css';

interface GalleryImage {
    original: string;
    originalAlt: string;
    isVideo?: boolean;
}

type NavHandler = MouseEventHandler<SVGSVGElement>;

const Gallery = () => {
    const [images, setImages] = useState<GalleryImage[]>([]);
    const [loading, setLoading] = useState(true);
    const galleryRef = useRef<{ play: () => void } | null>(null);

    useEffect(() => {
        const fetchGalleryItems = async () => {
            try {
                const response = await getAllGallery();

                if (response.success && response.data) {
                    setImages([{
                        original: GalleryVideo,
                        originalAlt: "Spa A'lita Video",
                        isVideo: true,
                    }, ...response.data.map((item: { url?: string }) => ({
                        original: item.url || '',
                        originalAlt: 'Spa A\'lita Home Banner',
                    }))]);
                } else {
                    setImages([{
                        original: GalleryVideo,
                        originalAlt: "Spa A'lita Video",
                        isVideo: true,
                    }]);
                }
            } catch (err) {
                console.warn(err);
                setImages([{
                    original: GalleryVideo,
                    originalAlt: "Spa A'lita Video",
                    isVideo: true,
                }]);
            } finally {
                setLoading(false);
            }
        };
        fetchGalleryItems();
    }, []);

    if (loading) {
        return (
            <div className="container">
                <div className="loading-spinner text-center py-5">
                    <p>Loading gallery...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="container-fluid gallery-container" id="gallery-section">
            <div className="image-gallery-wrapper sliders mb-5">
                <ImageGallery
                    ref={galleryRef}
                    items={images}
                    showBullets={true}
                    showIndex={false}
                    showThumbnails={false}
                    lazyLoad={true}
                    thumbnailPosition="bottom"
                    showPlayButton={false}
                    renderLeftNav={(onClick: NavHandler) => (
                        <ArrowBackIosIcon className="ArrowLeftIcon" onClick={onClick} />
                    )}
                    renderRightNav={(onClick: NavHandler) => (
                        <ArrowForwardIosIcon className="ArrowRightIcon" onClick={onClick} />
                    )}
                    renderFullscreenButton={(onClick: NavHandler) => (
                        <OpenInFullIcon className="fullScreenButton" onClick={onClick} />
                    )}
                    renderCustomControls={() => (
                        <nav className="gallery-social-links" aria-label="Social media">
                            <a href="https://www.facebook.com/" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                                <FacebookIcon />
                            </a>
                            <a href="https://twitter.com/" target="_blank" rel="noopener noreferrer" aria-label="Twitter">
                                <TwitterIcon />
                            </a>
                            <a href="https://www.linkedin.com/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">
                                <LinkedInIcon />
                            </a>
                            <a href="https://www.pinterest.com/" target="_blank" rel="noopener noreferrer" aria-label="Pinterest">
                                <PinterestIcon />
                            </a>
                            <a href="https://www.tumblr.com/" target="_blank" rel="noopener noreferrer" aria-label="Tumblr">
                                <span aria-hidden="true">t</span>
                            </a>
                        </nav>
                    )}
                    useBrowserFullscreen={true}
                    autoPlay={false}
                    slideInterval={4000}
                    slideDuration={450}
                    swipeThreshold={50}
                    showNav={true}
                    indexSeparator=" of "
                    additionalClass="custom-image-gallery"
                    renderItem={(item: GalleryImage) => item.isVideo ? (
                        <video
                            className="gallery-video-slide"
                            src={item.original}
                            controls
                            autoPlay
                            muted
                            playsInline
                            aria-label={item.originalAlt}
                            onEnded={() => galleryRef.current?.play()}
                        />
                    ) : (
                        <img
                            src={item.original}
                            alt={item.originalAlt}
                        />
                    )}
                />
            </div>
        </div>
    );
};

export default Gallery;
