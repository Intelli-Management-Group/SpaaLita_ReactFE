import { BUSINESS_HOURS, CONTENT } from './homeConstants';
import BusinessVideo from '../../assets/video/WhatsApp Video 2026-12-15 at 4.17.57 AM.mp4';

const BusinessHours = () => {
  return (
    <div className="my-5" id="business-hours">
      <div className="col-lg-4 col-sm-6 m-auto text-center">
        <h5 className="text-center mt-2 mb-4">{CONTENT.BUSINESS_HOURS.TITLE}</h5>
        {BUSINESS_HOURS.map(({ day, hours }) => (
          <div key={day}>
            <p className="mb-1 custom-font-weight">{day}</p>
            <p className="mb-4">{hours}</p>
          </div>
        ))}
        <h5 className="custom-font-weight mt-4 mb-3">{CONTENT.BUSINESS_HOURS.FLEXIBLE_TITLE}</h5>
        <p>{CONTENT.BUSINESS_HOURS.FLEXIBLE_DESCRIPTION}</p>
        <p>{CONTENT.BUSINESS_HOURS.NOTE}</p>
        <p className="mb-1">Phone: <a href="tel:+12504782252">{CONTENT.BUSINESS_HOURS.PHONE}</a></p>
        <p>Email: <a href={`mailto:${CONTENT.BUSINESS_HOURS.EMAIL}`}>{CONTENT.BUSINESS_HOURS.EMAIL}</a></p>
        <video
          className="business-hours-video"
          src={BusinessVideo}
          autoPlay
          muted
          loop
          playsInline
          controls
          aria-label="Spa A'lita business video"
        />
      </div>
    </div>
  );
};

export default BusinessHours;
